// Package services contains all business rules. Every point/XP change goes through here,
// so the client is never trusted with balances or reward amounts.
package services

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"math"
	"math/big"
	"sort"
	"strings"
	"sync"
	"time"

	"virtualbet/models"
)

type Err struct {
	Code int
	Msg  string
}

func (e *Err) Error() string { return e.Msg }

func bad(msg string) error { return &Err{400, msg} }

const InitialBalance = 1000

var Diff = map[string]float64{"easy": 1, "medium": 1.5, "hard": 2, "expert": 3}

var GameIDs = []string{"dice", "coin", "rps", "mines", "memory", "number", "reflex", "cards"}

func Token() string {
	b := make([]byte, 24)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func RandInt(n int) int {
	v, _ := rand.Int(rand.Reader, big.NewInt(int64(n)))
	return int(v.Int64())
}

func Level(xp int) int { return int(math.Sqrt(float64(xp)/100)) + 1 }

func LevelFloor(l int) int { return 100 * (l - 1) * (l - 1) }

func Today(t time.Time) string { return t.Format("2006-01-02") }

func Week(t time.Time) string {
	y, w := t.ISOWeek()
	return fmt.Sprintf("%d-W%02d", y, w)
}

func log(p *models.Player, text string) {
	p.Activity = append([]models.Activity{{At: time.Now(), Text: text}}, p.Activity...)
	if len(p.Activity) > 30 {
		p.Activity = p.Activity[:30]
	}
}

// Normalize fixes nil maps and resets weekly counters.
func Normalize(p *models.Player) {
	if p.Stats == nil {
		p.Stats = map[string]*models.GameStat{}
	}
	if p.Achievements == nil {
		p.Achievements = map[string]time.Time{}
	}
	if p.Missions == nil {
		p.Missions = map[string]*models.MissionProgress{}
	}
	if p.Redeemed == nil {
		p.Redeemed = map[string]time.Time{}
	}
	if p.Boosters == nil {
		p.Boosters = []models.Booster{}
	}
	if p.Owned == nil {
		p.Owned = []string{}
	}
	if p.Friends == nil {
		p.Friends = []string{}
	}
	if p.Activity == nil {
		p.Activity = []models.Activity{}
	}
	if p.MissionHistory == nil {
		p.MissionHistory = []models.Activity{}
	}
	if !p.Bot && p.WeekKey != Week(time.Now()) {
		p.WeekKey = Week(time.Now())
		p.WeeklyPoints = 0
	}
	// drop expired boosters
	now := time.Now()
	out := p.Boosters[:0]
	for _, b := range p.Boosters {
		if b.ExpiresAt.After(now) {
			out = append(out, b)
		}
	}
	p.Boosters = out
}

func NewPlayer(s *models.State, name string) (*models.Player, error) {
	name = strings.TrimSpace(name)
	if len(name) < 3 || len(name) > 16 {
		return nil, bad("O nome deve ter entre 3 e 16 caracteres.")
	}
	for _, p := range s.Players {
		if strings.EqualFold(p.Name, name) {
			return nil, &Err{409, "Esse nome já está em uso."}
		}
	}
	p := &models.Player{ID: "p" + Token()[:10], Name: name, Token: Token(), Avatar: "🎮", Title: "Novato",
		Points: InitialBalance, CreatedAt: time.Now(), Owned: []string{},
		Settings: models.Settings{Sound: true, Volume: 70, Theme: "purple"}}
	Normalize(p)
	log(p, "Conta criada com 1000 pontos fictícios de boas-vindas.")
	s.Players[p.ID] = p
	s.Tokens[p.Token] = p.ID
	return p, nil
}

func ActiveBoost(p *models.Player, kind string) int {
	for _, b := range p.Boosters {
		if b.Kind == kind && b.ExpiresAt.After(time.Now()) {
			return b.Multiplier
		}
	}
	return 1
}

// AddBooster rejects stacking: only one booster per kind may be active at a time.
func AddBooster(p *models.Player, kind string, mult, mins int, src string) error {
	if kind != "xp" && kind != "points" {
		return bad("Booster inválido.")
	}
	if ActiveBoost(p, kind) > 1 {
		return &Err{409, "Você já tem um booster deste tipo ativo. Aguarde ele expirar."}
	}
	p.Boosters = append(p.Boosters, models.Booster{Kind: kind, Multiplier: mult, ExpiresAt: time.Now().Add(time.Duration(mins) * time.Minute), Source: src})
	return nil
}

// Grant gives points/xp with no boosters (missions, codes, chests...).
func Grant(s *models.State, p *models.Player, pts, xp int, why string) {
	p.Points += pts
	p.WeeklyPoints += pts
	before := Level(p.XP)
	p.XP += xp
	if Level(p.XP) > before {
		log(p, fmt.Sprintf("Subiu para o nível %d!", Level(p.XP)))
	}
	if why != "" {
		log(p, why)
	}
	CheckAchievements(s, p)
}

type Reward struct {
	Win          bool     `json:"win"`
	Points       int      `json:"points"`
	XP           int      `json:"xp"`
	Combo        int      `json:"combo"`
	PointsMult   int      `json:"pointsMult"`
	XPMult       int      `json:"xpMult"`
	LevelUp      bool     `json:"levelUp"`
	Achievements []string `json:"achievements"`
}

// Finish applies a game result. basePts/baseXP are computed by the server.
func Finish(s *models.State, p *models.Player, game string, win bool, basePts, baseXP, score int) Reward {
	r := Reward{Win: win, PointsMult: ActiveBoost(p, "points"), XPMult: ActiveBoost(p, "xp")}
	if win {
		p.Combo++
	} else {
		p.Combo = 0
	}
	r.Combo = p.Combo
	comboBonus := 1 + math.Min(float64(p.Combo-1), 5)*0.1
	if !win {
		comboBonus = 1
	}
	scale := float64(s.Config.RewardScale) / 100
	r.Points = int(float64(basePts)*comboBonus*scale) * r.PointsMult
	r.XP = int(float64(baseXP)*scale) * r.XPMult
	st := p.Stats[game]
	if st == nil {
		st = &models.GameStat{}
		p.Stats[game] = st
	}
	st.Plays++
	if win {
		st.Wins++
	}
	if score > st.Best {
		st.Best = score
	}
	st.Earned += r.Points
	s.GamesPlayed[game]++
	before := len(p.Achievements)
	lvl := Level(p.XP)
	Grant(s, p, r.Points, r.XP, "")
	r.LevelUp = Level(p.XP) > lvl
	name := GameNames[game]
	if win {
		log(p, fmt.Sprintf("Venceu %s: +%d pts, +%d XP", name, r.Points, r.XP))
	} else {
		log(p, fmt.Sprintf("Jogou %s: +%d pts, +%d XP", name, r.Points, r.XP))
	}
	Track(s, p, "plays", 1)
	if win {
		Track(s, p, "wins", 1)
	}
	Track(s, p, "earned", r.Points)
	TrackDistinct(s, p, game)
	CheckAchievementsGame(p, game, score, win)
	if len(p.Achievements) > before {
		r.Achievements = newest(p, len(p.Achievements)-before)
	}
	return r
}

func newest(p *models.Player, n int) []string {
	type kv struct {
		k string
		t time.Time
	}
	var l []kv
	for k, t := range p.Achievements {
		l = append(l, kv{k, t})
	}
	sort.Slice(l, func(i, j int) bool { return l[i].t.After(l[j].t) })
	var out []string
	for i := 0; i < n && i < len(l); i++ {
		out = append(out, AchievementDefs[l[i].k].Name)
	}
	return out
}

var GameNames = map[string]string{"dice": "Dice Challenge", "coin": "Coin Flip Challenge", "rps": "Pedra Papel Tesoura",
	"mines": "Mines Puzzle", "memory": "Memory Challenge", "number": "Number Challenge", "reflex": "Reflex Challenge", "cards": "Card Strategy"}

// ---------- Achievements ----------

type AchDef struct {
	Name, Desc, Icon, Rarity string
}

var AchievementDefs = map[string]AchDef{
	"first_win":  {"Primeira Vitória", "Vença qualquer desafio.", "🥇", "Common"},
	"wins10":     {"Dez Vitórias", "Acumule 10 vitórias.", "🔟", "Rare"},
	"wins50":     {"Veterano", "Acumule 50 vitórias.", "🎖️", "Epic"},
	"level5":     {"Nível 5", "Alcance o nível 5.", "⭐", "Rare"},
	"level10":    {"Nível 10", "Alcance o nível 10.", "🌟", "Legendary"},
	"collector":  {"Colecionador", "Possua 3 itens da loja.", "🛍️", "Rare"},
	"reflex250":  {"Reflexo Relâmpago", "Média abaixo de 250ms no Reflex.", "⚡", "Epic"},
	"memory_pro": {"Memória Perfeita", "Memory sem erros.", "🧠", "Epic"},
	"combo5":     {"Combo x5", "Vença 5 desafios seguidos.", "🔥", "Epic"},
	"explorer":   {"Explorador", "Jogue os 8 jogos.", "🧭", "Rare"},
	"rich":       {"Magnata Fictício", "Tenha 10.000 pontos.", "💰", "Legendary"},
}

func unlock(p *models.Player, id string) {
	if _, ok := p.Achievements[id]; !ok {
		p.Achievements[id] = time.Now()
		log(p, "Conquista desbloqueada: "+AchievementDefs[id].Name)
	}
}

func CheckAchievements(s *models.State, p *models.Player) {
	wins := 0
	for _, st := range p.Stats {
		wins += st.Wins
	}
	if wins >= 1 {
		unlock(p, "first_win")
	}
	if wins >= 10 {
		unlock(p, "wins10")
	}
	if wins >= 50 {
		unlock(p, "wins50")
	}
	if Level(p.XP) >= 5 {
		unlock(p, "level5")
	}
	if Level(p.XP) >= 10 {
		unlock(p, "level10")
	}
	if len(p.Owned) >= 3 {
		unlock(p, "collector")
	}
	if p.Combo >= 5 {
		unlock(p, "combo5")
	}
	if len(p.Stats) >= 8 {
		unlock(p, "explorer")
	}
	if p.Points >= 10000 {
		unlock(p, "rich")
	}
}

func CheckAchievementsGame(p *models.Player, game string, score int, win bool) {
	if game == "reflex" && win && score >= 750 { // score = 1000 - avg ms
		unlock(p, "reflex250")
	}
	if game == "memory" && score >= 1000 {
		unlock(p, "memory_pro")
	}
	if p.Combo >= 5 {
		unlock(p, "combo5")
	}
	if len(p.Stats) >= 8 {
		unlock(p, "explorer")
	}
}

// ---------- Missions ----------

func period(t string) string {
	switch t {
	case "daily":
		return Today(time.Now())
	case "weekly":
		return Week(time.Now())
	}
	return "special"
}

func mp(p *models.Player, m *models.Mission) *models.MissionProgress {
	pr := p.Missions[m.ID]
	if pr == nil || pr.Period != period(m.Type) {
		pr = &models.MissionProgress{Period: period(m.Type)}
		p.Missions[m.ID] = pr
	}
	return pr
}

func Track(s *models.State, p *models.Player, metric string, n int) {
	for _, m := range s.Missions {
		if m.Active && m.Metric == metric {
			mp(p, m).Progress += n
		}
	}
}

func TrackDistinct(s *models.State, p *models.Player, game string) {
	idx := 0
	for i, g := range GameIDs {
		if g == game {
			idx = i
		}
	}
	for _, m := range s.Missions {
		if m.Active && m.Metric == "distinct" {
			pr := mp(p, m)
			pr.Progress |= 1 << idx
		}
	}
}

type MissionView struct {
	*models.Mission
	Progress int  `json:"progress"`
	Claimed  bool `json:"claimed"`
	Complete bool `json:"complete"`
}

func Missions(s *models.State, p *models.Player) []MissionView {
	var out []MissionView
	for _, m := range s.Missions {
		if !m.Active {
			continue
		}
		pr := mp(p, m)
		v := pr.Progress
		if m.Metric == "distinct" {
			v = popcount(pr.Progress)
		}
		if m.Metric == "level" {
			v = Level(p.XP)
		}
		if v > m.Goal {
			v = m.Goal
		}
		out = append(out, MissionView{m, v, pr.Claimed, v >= m.Goal})
	}
	return out
}

func popcount(x int) int {
	c := 0
	for x > 0 {
		c += x & 1
		x >>= 1
	}
	return c
}

func ClaimMission(s *models.State, p *models.Player, id string) (MissionView, error) {
	for _, v := range Missions(s, p) {
		if v.ID == id {
			if v.Claimed {
				return v, &Err{409, "Recompensa já resgatada."}
			}
			if !v.Complete {
				return v, bad("Missão ainda não concluída.")
			}
			mp(p, v.Mission).Claimed = true
			Grant(s, p, v.Points, v.XP, fmt.Sprintf("Missão concluída: %s (+%d pts)", v.Title, v.Points))
			p.MissionHistory = append([]models.Activity{{At: time.Now(), Text: fmt.Sprintf("%s — +%d pts, +%d XP", v.Title, v.Points, v.XP)}}, p.MissionHistory...)
			if len(p.MissionHistory) > 30 {
				p.MissionHistory = p.MissionHistory[:30]
			}
			v.Claimed = true
			return v, nil
		}
	}
	return MissionView{}, &Err{404, "Missão não encontrada."}
}

// ---------- Daily login / chest / birthday ----------

func DailyStatus(s *models.State, p *models.Player) map[string]any {
	today := Today(time.Now())
	yesterday := Today(time.Now().AddDate(0, 0, -1))
	streak := p.Streak
	if p.LoginClaimedDay != today && p.LoginClaimedDay != yesterday {
		streak = 0
	}
	day := streak % 7
	if p.LoginClaimedDay == today {
		day = (streak - 1) % 7
	}
	return map[string]any{"rewards": s.Config.LoginRewards, "streak": streak, "day": day,
		"claimedToday": p.LoginClaimedDay == today}
}

func ClaimDaily(s *models.State, p *models.Player) (int, error) {
	today := Today(time.Now())
	if p.LoginClaimedDay == today {
		return 0, &Err{409, "Recompensa diária já resgatada hoje."}
	}
	if p.LoginClaimedDay != Today(time.Now().AddDate(0, 0, -1)) {
		p.Streak = 0
	}
	amt := s.Config.LoginRewards[p.Streak%7]
	p.Streak++
	p.LoginClaimedDay = today
	Grant(s, p, amt, 20, fmt.Sprintf("Login diário (dia %d): +%d pts", (p.Streak-1)%7+1, amt))
	return amt, nil
}

func OpenChest(s *models.State, p *models.Player) error {
	if time.Now().Before(p.ChestReadyAt) {
		return &Err{409, "O baú ainda está recarregando."}
	}
	p.ChestReadyAt = time.Now().Add(time.Duration(s.Config.ChestHours) * time.Hour)
	Grant(s, p, s.Config.ChestPoints, s.Config.ChestXP, fmt.Sprintf("Baú gratuito aberto: +%d pts, +%d XP", s.Config.ChestPoints, s.Config.ChestXP))
	return nil
}

func ClaimBirthday(s *models.State, p *models.Player) error {
	now := time.Now()
	if p.Birthday == "" {
		return bad("Defina sua data de aniversário nas configurações.")
	}
	if p.Birthday != now.Format("01-02") {
		return bad("Hoje não é seu aniversário. 🎂")
	}
	if p.BirthdayYear == now.Year() {
		return &Err{409, "Presente de aniversário já resgatado este ano."}
	}
	p.BirthdayYear = now.Year()
	Grant(s, p, s.Config.BirthdayPoints, 200, "Feliz aniversário! Presente resgatado.")
	return nil
}

// ---------- Shop ----------

func owns(p *models.Player, id string) bool {
	for _, o := range p.Owned {
		if o == id {
			return true
		}
	}
	return false
}

func Buy(s *models.State, p *models.Player, id string) (*models.ShopItem, error) {
	var it *models.ShopItem
	for _, x := range s.Shop {
		if x.ID == id && x.Active {
			it = x
		}
	}
	if it == nil {
		return nil, &Err{404, "Item indisponível."}
	}
	isBoost := it.BoostKind != "" && len(it.Bundle) == 0
	if !isBoost && owns(p, id) {
		return nil, &Err{409, "Você já possui este item."}
	}
	if p.Points < it.Price {
		return nil, bad("Pontos insuficientes.")
	}
	if it.BoostKind != "" {
		if err := AddBooster(p, it.BoostKind, it.BoostMult, it.BoostMins, it.Name); err != nil {
			return nil, err
		}
	}
	p.Points -= it.Price
	if !isBoost {
		p.Owned = append(p.Owned, id)
		for _, b := range it.Bundle {
			if !owns(p, b) {
				p.Owned = append(p.Owned, b)
			}
		}
	}
	log(p, fmt.Sprintf("Comprou %s por %d pts", it.Name, it.Price))
	CheckAchievements(s, p)
	return it, nil
}

func Equip(s *models.State, p *models.Player, id string) error {
	if id == "" {
		return bad("Item inválido.")
	}
	if !owns(p, id) {
		return bad("Você não possui este item.")
	}
	for _, it := range s.Shop {
		if it.ID != id {
			continue
		}
		switch it.Category {
		case "Avatars":
			p.Avatar = it.Icon
		case "Titles":
			p.Title = strings.TrimPrefix(it.Name, "Título: ")
		case "Profile Frames":
			p.Frame = id
		case "Visual Effects", "Cosmetic Items":
			p.Effect = id
		default:
			return bad("Este item não pode ser equipado.")
		}
		return nil
	}
	return &Err{404, "Item não encontrado."}
}

// ---------- Promo codes ----------

func Redeem(s *models.State, p *models.Player, code string) (*models.PromoCode, error) {
	code = strings.ToUpper(strings.TrimSpace(code))
	c := s.Codes[code]
	if c == nil || !c.Active {
		return nil, &Err{404, "Código inválido."}
	}
	if time.Now().After(c.ExpiresAt) {
		return nil, bad("Este código expirou.")
	}
	if _, ok := p.Redeemed[code]; ok {
		return nil, &Err{409, "Você já resgatou este código."}
	}
	if c.MaxUses > 0 && c.Uses >= c.MaxUses {
		return nil, bad("Limite de resgates deste código atingido.")
	}
	if c.BoostKind != "" {
		if err := AddBooster(p, c.BoostKind, c.BoostMult, c.BoostMins, "Código "+code); err != nil {
			return nil, err
		}
	}
	if c.ItemID != "" && !owns(p, c.ItemID) {
		p.Owned = append(p.Owned, c.ItemID)
	}
	c.Uses++
	p.Redeemed[code] = time.Now()
	Grant(s, p, c.Points, 0, "Código resgatado: "+code)
	Track(s, p, "redeem", 1)
	return c, nil
}

// ---------- Games ----------

type session struct {
	Game   string
	Diff   string
	Secret int
	Tries  int
	Card   int
	Streak int
	Mines  map[int]bool
	Open   map[int]bool
	Size   int
	Start  time.Time
}

var (
	sessMu   sync.Mutex
	sessions = map[string]*session{}
)

func diffOf(req map[string]any) (string, float64, error) {
	d, _ := req["difficulty"].(string)
	if d == "" {
		d = "easy"
	}
	m, ok := Diff[d]
	if !ok {
		return "", 0, bad("Dificuldade inválida.")
	}
	return d, m, nil
}

func num(req map[string]any, k string) float64 {
	f, _ := req[k].(float64)
	return f
}

func str(req map[string]any, k string) string {
	v, _ := req[k].(string)
	return v
}

// Play runs one action of a game. The server generates all outcomes and computes every reward.
func Play(s *models.State, p *models.Player, game string, req map[string]any) (map[string]any, error) {
	action := str(req, "action")
	key := p.ID + ":" + game
	sessMu.Lock()
	defer sessMu.Unlock()
	instant := action == "" || action == "play" || action == "submit"
	if instant && time.Since(p.LastPlayAt) < 700*time.Millisecond {
		return nil, &Err{429, "Calma! Aguarde um instante entre as jogadas."}
	}
	if instant {
		p.LastPlayAt = time.Now()
	}
	out := map[string]any{}
	switch game {
	case "dice":
		g := str(req, "guess")
		a, b := RandInt(6)+1, RandInt(6)+1
		sum := a + b
		win := (g == "high" && sum > 7) || (g == "low" && sum < 7) || (g == "seven" && sum == 7)
		if g != "high" && g != "low" && g != "seven" {
			return nil, bad("Escolha: maior, menor ou sete.")
		}
		pts, xp := 0, 8
		if win {
			pts, xp = 40, 25
			if g == "seven" {
				pts, xp = 140, 60
			}
		}
		out["dice"] = []int{a, b}
		out["reward"] = Finish(s, p, game, win, pts, xp, sum)
	case "coin":
		calls, _ := req["calls"].([]any)
		if len(calls) < 1 || len(calls) > 5 {
			return nil, bad("Faça de 1 a 5 previsões.")
		}
		var res []string
		hits := 0
		for _, c := range calls {
			r := []string{"cara", "coroa"}[RandInt(2)]
			res = append(res, r)
			if c == r {
				hits++
			}
		}
		n := len(calls)
		win := hits == n
		pts := 0
		if win {
			pts = 25 * (1 << (n - 1))
		}
		out["results"], out["hits"] = res, hits
		out["reward"] = Finish(s, p, game, win, pts, 6+hits*6, hits)
	case "rps":
		mv := str(req, "move")
		moves := []string{"pedra", "papel", "tesoura"}
		mi := -1
		for i, m := range moves {
			if m == mv {
				mi = i
			}
		}
		if mi < 0 {
			return nil, bad("Jogada inválida.")
		}
		ci := RandInt(3)
		outcome := "empate"
		pts, xp := 10, 8
		if (mi-ci+3)%3 == 1 {
			outcome, pts, xp = "vitoria", 50, 20
		} else if mi != ci {
			outcome, pts, xp = "derrota", 0, 5
		}
		out["cpu"], out["outcome"] = moves[ci], outcome
		out["reward"] = Finish(s, p, game, outcome == "vitoria", pts, xp, 0)
	case "number":
		switch action {
		case "start":
			d, _, err := diffOf(req)
			if err != nil {
				return nil, err
			}
			max := map[string]int{"easy": 50, "medium": 100, "hard": 500, "expert": 1000}[d]
			sessions[key] = &session{Game: game, Diff: d, Secret: RandInt(max) + 1, Size: max, Start: time.Now()}
			out["max"], out["maxTries"] = max, maxTries(d)
		case "guess":
			ss := sessions[key]
			if ss == nil {
				return nil, bad("Inicie uma partida primeiro.")
			}
			g := int(num(req, "guess"))
			if g < 1 || g > ss.Size {
				return nil, bad(fmt.Sprintf("Escolha um número entre 1 e %d.", ss.Size))
			}
			ss.Tries++
			out["tries"] = ss.Tries
			switch {
			case g == ss.Secret:
				left := maxTries(ss.Diff) - ss.Tries
				pts := int(float64(40+left*15) * Diff[ss.Diff])
				out["hint"], out["done"] = "acertou", true
				out["reward"] = Finish(s, p, game, true, pts, int(30*Diff[ss.Diff]), left+1)
				delete(sessions, key)
			case ss.Tries >= maxTries(ss.Diff):
				out["hint"], out["done"], out["secret"] = "fim", true, ss.Secret
				out["reward"] = Finish(s, p, game, false, 0, 10, 0)
				delete(sessions, key)
			case g < ss.Secret:
				out["hint"] = "maior"
			default:
				out["hint"] = "menor"
			}
		default:
			return nil, bad("Ação inválida.")
		}
	case "cards":
		switch action {
		case "start":
			d, _, err := diffOf(req)
			if err != nil {
				return nil, err
			}
			sessions[key] = &session{Game: game, Diff: d, Card: RandInt(13) + 1}
			out["card"] = sessions[key].Card
		case "guess", "stop":
			ss := sessions[key]
			if ss == nil {
				return nil, bad("Inicie uma partida primeiro.")
			}
			if action == "guess" {
				g := str(req, "guess")
				next := RandInt(13) + 1
				for next == ss.Card {
					next = RandInt(13) + 1
				}
				ok := (g == "higher" && next > ss.Card) || (g == "lower" && next < ss.Card)
				out["card"], out["correct"] = next, ok
				ss.Card = next
				if ok {
					ss.Streak++
					out["streak"] = ss.Streak
					if ss.Streak < 10 {
						return out, nil
					}
				}
			}
			win := ss.Streak >= 3
			pts := int(float64(ss.Streak*ss.Streak*6) * Diff[ss.Diff])
			out["streak"], out["done"] = ss.Streak, true
			out["reward"] = Finish(s, p, game, win, pts, 8+ss.Streak*5, ss.Streak)
			delete(sessions, key)
		default:
			return nil, bad("Ação inválida.")
		}
	case "mines":
		switch action {
		case "start":
			d, _, err := diffOf(req)
			if err != nil {
				return nil, err
			}
			size := map[string]int{"easy": 5, "medium": 6, "hard": 7, "expert": 8}[d]
			count := map[string]int{"easy": 3, "medium": 6, "hard": 10, "expert": 15}[d]
			ss := &session{Game: game, Diff: d, Size: size, Mines: map[int]bool{}, Open: map[int]bool{}}
			for len(ss.Mines) < count {
				ss.Mines[RandInt(size*size)] = true
			}
			sessions[key] = ss
			out["size"], out["mines"] = size, count
		case "reveal", "stop":
			ss := sessions[key]
			if ss == nil {
				return nil, bad("Inicie uma partida primeiro.")
			}
			total := ss.Size*ss.Size - len(ss.Mines)
			finish := action == "stop"
			hit := false
			if action == "reveal" {
				c := int(num(req, "cell"))
				if c < 0 || c >= ss.Size*ss.Size || ss.Open[c] {
					return nil, bad("Célula inválida.")
				}
				if ss.Mines[c] {
					hit, finish = true, true
				} else {
					ss.Open[c] = true
					out["cell"], out["adjacent"] = c, adjacent(ss, c)
					if len(ss.Open) == total {
						finish = true
					}
				}
			}
			out["opened"] = len(ss.Open)
			if finish {
				var mines []int
				for m := range ss.Mines {
					mines = append(mines, m)
				}
				cleared := len(ss.Open) == total
				pts := int(float64(len(ss.Open)*6) * Diff[ss.Diff])
				if hit {
					pts /= 2 // partial credit for cells cleared before the mistake
				}
				if cleared {
					pts += int(150 * Diff[ss.Diff])
				}
				out["done"], out["hit"], out["minesAt"], out["cleared"] = true, hit, mines, cleared
				out["reward"] = Finish(s, p, game, cleared || (!hit && len(ss.Open) >= total/2), pts, 10+len(ss.Open)*2, len(ss.Open))
				delete(sessions, key)
			}
		default:
			return nil, bad("Ação inválida.")
		}
	case "memory":
		d, m, err := diffOf(req)
		if err != nil {
			return nil, err
		}
		pairs := map[string]int{"easy": 6, "medium": 8, "hard": 10, "expert": 12}[d]
		moves, secs := int(num(req, "moves")), num(req, "seconds")
		// plausibility checks: you cannot finish with fewer moves than pairs, or faster than ~0.6s per pair
		if moves < pairs || secs < float64(pairs)*0.6 || moves > 500 {
			return nil, bad("Resultado inválido rejeitado pelo servidor.")
		}
		eff := float64(pairs) / float64(moves) // 1.0 = perfect
		score := int(eff * 1000)
		pts := int((60 + eff*140) * m)
		out["reward"] = Finish(s, p, game, true, pts, int(30*m), score)
		out["score"] = score
	case "reflex":
		d, m, err := diffOf(req)
		if err != nil {
			return nil, err
		}
		times, _ := req["times"].([]any)
		if len(times) != 5 {
			return nil, bad("São necessárias 5 medições.")
		}
		sum := 0.0
		for _, t := range times {
			f, _ := t.(float64)
			if f < 100 || f > 3000 { // below 100ms is not humanly possible
				return nil, bad("Tempo de reação inválido rejeitado pelo servidor.")
			}
			sum += f
		}
		avg := sum / 5
		target := map[string]float64{"easy": 450, "medium": 380, "hard": 320, "expert": 270}[d]
		win := avg <= target
		pts := 0
		if win {
			pts = int((target - avg + 50) * m * 0.8)
		}
		score := int(math.Max(0, 1000-avg))
		out["avg"], out["target"] = int(avg), int(target)
		out["reward"] = Finish(s, p, game, win, pts, int(15*m), score)
	default:
		return nil, &Err{404, "Jogo não encontrado."}
	}
	return out, nil
}

func maxTries(d string) int {
	return map[string]int{"easy": 8, "medium": 8, "hard": 10, "expert": 11}[d]
}

func adjacent(ss *session, c int) int {
	n := 0
	r, col := c/ss.Size, c%ss.Size
	for dr := -1; dr <= 1; dr++ {
		for dc := -1; dc <= 1; dc++ {
			rr, cc := r+dr, col+dc
			if (dr != 0 || dc != 0) && rr >= 0 && cc >= 0 && rr < ss.Size && cc < ss.Size && ss.Mines[rr*ss.Size+cc] {
				n++
			}
		}
	}
	return n
}
