// Package handlers exposes the REST/JSON API.
package handlers

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"net/http"
	"sort"
	"strings"
	"time"

	"virtualbet/database"
	"virtualbet/models"
	"virtualbet/services"
)

type API struct {
	DB         database.Store
	AdminToken string
}

type ctxFn func(w http.ResponseWriter, r *http.Request, s *models.State, p *models.Player) (any, error)

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func fail(w http.ResponseWriter, err error) {
	var e *services.Err
	if errors.As(err, &e) {
		writeJSON(w, e.Code, map[string]string{"error": e.Msg})
		return
	}
	writeJSON(w, 500, map[string]string{"error": "Erro interno."})
}

func body(r *http.Request) map[string]any {
	m := map[string]any{}
	json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<16)).Decode(&m)
	return m
}

func s(m map[string]any, k string) string { v, _ := m[k].(string); return v }

// Auth wraps a player handler: resolves the bearer token and runs fn inside a write transaction.
func (a *API) Auth(fn ctxFn) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		tok := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		var out any
		err := a.DB.Write(func(st *models.State) error {
			p := st.Players[st.Tokens[tok]]
			if tok == "" || p == nil {
				return &services.Err{Code: 401, Msg: "Sessão inválida. Entre novamente."}
			}
			if p.Banned {
				return &services.Err{Code: 403, Msg: "Conta suspensa."}
			}
			services.Normalize(p)
			var err error
			out, err = fn(w, r, st, p)
			return err
		})
		if err != nil {
			fail(w, err)
			return
		}
		writeJSON(w, 200, out)
	}
}

// Admin protects administrative routes with a server-side token (env ADMIN_TOKEN).
func (a *API) Admin(fn func(r *http.Request, st *models.State) (any, error)) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		got := r.Header.Get("X-Admin-Token")
		if a.AdminToken == "" || subtle.ConstantTimeCompare([]byte(got), []byte(a.AdminToken)) != 1 {
			writeJSON(w, 403, map[string]string{"error": "Acesso administrativo negado."})
			return
		}
		var out any
		err := a.DB.Write(func(st *models.State) error {
			var err error
			out, err = fn(r, st)
			return err
		})
		if err != nil {
			fail(w, err)
			return
		}
		writeJSON(w, 200, out)
	}
}

func View(p *models.Player) map[string]any {
	l := services.Level(p.XP)
	return map[string]any{"player": p, "level": l, "levelFloor": services.LevelFloor(l), "nextLevel": services.LevelFloor(l + 1)}
}

func (a *API) Register(w http.ResponseWriter, r *http.Request) {
	b := body(r)
	var p *models.Player
	err := a.DB.Write(func(st *models.State) error {
		var err error
		p, err = services.NewPlayer(st, s(b, "name"))
		return err
	})
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, 200, map[string]any{"token": p.Token, "me": View(p)})
}

func (a *API) Me(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
	return View(p), nil
}

func activeEvents(st *models.State) []*models.Event {
	out := []*models.Event{}
	for _, e := range st.Events {
		if e.End.After(time.Now()) {
			out = append(out, e)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Start.Before(out[j].Start) })
	return out
}

func (a *API) Dashboard(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
	return map[string]any{"me": View(p), "missions": services.Missions(st, p), "daily": services.DailyStatus(st, p),
		"events": activeEvents(st), "achievementDefs": services.AchievementDefs,
		"chest":          map[string]any{"readyAt": p.ChestReadyAt, "points": st.Config.ChestPoints, "xp": st.Config.ChestXP, "hours": st.Config.ChestHours},
		"birthdayPoints": st.Config.BirthdayPoints}, nil
}

func (a *API) Action(name string) ctxFn {
	return func(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
		b := body(r)
		var err error
		var extra any
		switch name {
		case "daily":
			extra, err = services.ClaimDaily(st, p)
		case "chest":
			err = services.OpenChest(st, p)
		case "birthday":
			err = services.ClaimBirthday(st, p)
		case "buy":
			extra, err = services.Buy(st, p, s(b, "id"))
		case "equip":
			err = services.Equip(st, p, s(b, "id"))
		case "mission":
			extra, err = services.ClaimMission(st, p, s(b, "id"))
		case "redeem":
			extra, err = services.Redeem(st, p, s(b, "code"))
		}
		if err != nil {
			return nil, err
		}
		return map[string]any{"me": View(p), "result": extra}, nil
	}
}

func (a *API) Game(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
	game := strings.TrimPrefix(r.URL.Path, "/api/games/")
	res, err := services.Play(st, p, game, body(r))
	if err != nil {
		return nil, err
	}
	res["me"] = View(p)
	return res, nil
}

func (a *API) Shop(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
	var items []*models.ShopItem
	for _, it := range st.Shop {
		if it.Active {
			items = append(items, it)
		}
	}
	return map[string]any{"items": items, "me": View(p)}, nil
}

func (a *API) Missions(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
	return map[string]any{"missions": services.Missions(st, p), "history": p.MissionHistory, "me": View(p)}, nil
}

type lbRow struct {
	ID           string `json:"id"`
	Name         string `json:"name"`
	Avatar       string `json:"avatar"`
	Title        string `json:"title"`
	Level        int    `json:"level"`
	Points       int    `json:"points"`
	Weekly       int    `json:"weekly"`
	Achievements int    `json:"achievements"`
	Highlight    string `json:"highlight"`
	Friend       bool   `json:"friend"`
}

func (a *API) Leaderboard(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
	var rows []lbRow
	for _, q := range st.Players {
		if q.Banned {
			continue
		}
		services.Normalize(q)
		hl := ""
		var last time.Time
		for k, t := range q.Achievements {
			if t.After(last) {
				last, hl = t, services.AchievementDefs[k].Icon+" "+services.AchievementDefs[k].Name
			}
		}
		fr := false
		for _, f := range p.Friends {
			fr = fr || f == q.ID
		}
		rows = append(rows, lbRow{q.ID, q.Name, q.Avatar, q.Title, services.Level(q.XP), q.Points, q.WeeklyPoints, len(q.Achievements), hl, fr})
	}
	sort.Slice(rows, func(i, j int) bool { return rows[i].Points > rows[j].Points })
	return map[string]any{"rows": rows, "me": p.ID}, nil
}

func (a *API) Profile(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
	id := strings.TrimPrefix(r.URL.Path, "/api/players/")
	q := st.Players[id]
	if q == nil {
		return nil, &services.Err{Code: 404, Msg: "Jogador não encontrado."}
	}
	services.Normalize(q)
	return map[string]any{"player": map[string]any{"id": q.ID, "name": q.Name, "avatar": q.Avatar, "title": q.Title, "frame": q.Frame,
		"level": services.Level(q.XP), "xp": q.XP, "points": q.Points, "stats": q.Stats, "achievements": q.Achievements},
		"mine": map[string]any{"stats": p.Stats, "level": services.Level(p.XP), "points": p.Points}, "achievementDefs": services.AchievementDefs}, nil
}

func (a *API) Friend(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
	b := body(r)
	name := strings.TrimSpace(s(b, "name"))
	for _, q := range st.Players {
		if strings.EqualFold(q.Name, name) {
			if q.ID == p.ID {
				return nil, &services.Err{Code: 400, Msg: "Você não pode adicionar a si mesmo."}
			}
			for i, f := range p.Friends {
				if f == q.ID {
					if s(b, "op") == "remove" {
						p.Friends = append(p.Friends[:i], p.Friends[i+1:]...)
						return View(p), nil
					}
					return nil, &services.Err{Code: 409, Msg: "Já é seu amigo."}
				}
			}
			p.Friends = append(p.Friends, q.ID)
			return View(p), nil
		}
	}
	return nil, &services.Err{Code: 404, Msg: "Jogador não encontrado."}
}

func (a *API) Settings(w http.ResponseWriter, r *http.Request, st *models.State, p *models.Player) (any, error) {
	var b struct {
		Settings *models.Settings `json:"settings"`
		Birthday *string          `json:"birthday"`
		Name     *string          `json:"name"`
	}
	json.NewDecoder(r.Body).Decode(&b)
	if b.Settings != nil {
		if b.Settings.Volume < 0 || b.Settings.Volume > 100 {
			return nil, &services.Err{Code: 400, Msg: "Volume inválido."}
		}
		p.Settings = *b.Settings
	}
	if b.Birthday != nil {
		if *b.Birthday != "" {
			if _, err := time.Parse("01-02", *b.Birthday); err != nil {
				return nil, &services.Err{Code: 400, Msg: "Data de aniversário inválida."}
			}
		}
		p.Birthday = *b.Birthday
	}
	if b.Name != nil && *b.Name != p.Name {
		n := strings.TrimSpace(*b.Name)
		if len(n) < 3 || len(n) > 16 {
			return nil, &services.Err{Code: 400, Msg: "O nome deve ter entre 3 e 16 caracteres."}
		}
		for _, q := range st.Players {
			if q.ID != p.ID && strings.EqualFold(q.Name, n) {
				return nil, &services.Err{Code: 409, Msg: "Esse nome já está em uso."}
			}
		}
		p.Name = n
	}
	return View(p), nil
}

// ---------------- Admin ----------------

func (a *API) AdminOverview(r *http.Request, st *models.State) (any, error) {
	var players []map[string]any
	total := 0
	for _, p := range st.Players {
		if p.Bot {
			continue
		}
		total += p.Points
		players = append(players, map[string]any{"id": p.ID, "name": p.Name, "points": p.Points, "level": services.Level(p.XP), "banned": p.Banned, "createdAt": p.CreatedAt})
	}
	plays := 0
	for _, n := range st.GamesPlayed {
		plays += n
	}
	var codes []*models.PromoCode
	for _, c := range st.Codes {
		codes = append(codes, c)
	}
	sort.Slice(codes, func(i, j int) bool { return codes[i].Code < codes[j].Code })
	return map[string]any{"players": players, "codes": codes, "shop": st.Shop, "missions": st.Missions, "events": st.Events,
		"config": st.Config, "gamesPlayed": st.GamesPlayed,
		"analytics": map[string]any{"players": len(players), "totalPlays": plays, "pointsInCirculation": total}}, nil
}

func decode(r *http.Request, v any) error {
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		return &services.Err{Code: 400, Msg: "JSON inválido."}
	}
	return nil
}

func (a *API) AdminPlayer(r *http.Request, st *models.State) (any, error) {
	var b struct {
		ID     string `json:"id"`
		Delta  int    `json:"delta"`
		Banned *bool  `json:"banned"`
	}
	if err := decode(r, &b); err != nil {
		return nil, err
	}
	p := st.Players[b.ID]
	if p == nil || p.Bot {
		return nil, &services.Err{Code: 404, Msg: "Jogador não encontrado."}
	}
	p.Points += b.Delta
	if p.Points < 0 {
		p.Points = 0
	}
	if b.Banned != nil {
		p.Banned = *b.Banned
	}
	return p, nil
}

func (a *API) AdminCode(r *http.Request, st *models.State) (any, error) {
	var c models.PromoCode
	if err := decode(r, &c); err != nil {
		return nil, err
	}
	c.Code = strings.ToUpper(strings.TrimSpace(c.Code))
	if len(c.Code) < 3 || c.Points < 0 || c.MaxUses < 0 {
		return nil, &services.Err{Code: 400, Msg: "Dados do código inválidos."}
	}
	if c.BoostKind != "" && (c.BoostMult < 2 || c.BoostMins < 1) {
		return nil, &services.Err{Code: 400, Msg: "Booster inválido."}
	}
	if old := st.Codes[c.Code]; old != nil {
		c.Uses = old.Uses
	}
	if c.ExpiresAt.IsZero() {
		c.ExpiresAt = time.Now().AddDate(0, 1, 0)
	}
	st.Codes[c.Code] = &c
	return c, nil
}

func (a *API) AdminShop(r *http.Request, st *models.State) (any, error) {
	var it models.ShopItem
	if err := decode(r, &it); err != nil {
		return nil, err
	}
	if it.ID == "" || it.Price < 0 || it.Name == "" {
		return nil, &services.Err{Code: 400, Msg: "Item inválido."}
	}
	for i, x := range st.Shop {
		if x.ID == it.ID {
			// keep booster/bundle config, edit presentation & price
			x.Name, x.Price, x.Active, x.Rarity = it.Name, it.Price, it.Active, it.Rarity
			if it.Desc != "" {
				x.Desc = it.Desc
			}
			st.Shop[i] = x
			return x, nil
		}
	}
	if it.Category == "" {
		it.Category = "Cosmetic Items"
	}
	if it.Icon == "" {
		it.Icon = "🎁"
	}
	st.Shop = append(st.Shop, &it)
	return it, nil
}

func (a *API) AdminMission(r *http.Request, st *models.State) (any, error) {
	var m models.Mission
	if err := decode(r, &m); err != nil {
		return nil, err
	}
	if m.Goal < 1 || m.Points < 0 || m.XP < 0 {
		return nil, &services.Err{Code: 400, Msg: "Missão inválida."}
	}
	for _, x := range st.Missions {
		if x.ID == m.ID {
			x.Title, x.Goal, x.Points, x.XP, x.Active = m.Title, m.Goal, m.Points, m.XP, m.Active
			return x, nil
		}
	}
	valid := map[string]bool{"plays": true, "wins": true, "earned": true, "distinct": true, "level": true, "redeem": true}
	if !valid[m.Metric] || (m.Type != "daily" && m.Type != "weekly" && m.Type != "special") {
		return nil, &services.Err{Code: 400, Msg: "Tipo ou métrica inválidos."}
	}
	m.ID = "m" + services.Token()[:6]
	st.Missions = append(st.Missions, &m)
	return m, nil
}

func (a *API) AdminEvent(r *http.Request, st *models.State) (any, error) {
	var e models.Event
	if err := decode(r, &e); err != nil {
		return nil, err
	}
	if e.Title == "" || !e.End.After(e.Start) {
		return nil, &services.Err{Code: 400, Msg: "Evento inválido."}
	}
	e.ID = "e" + services.Token()[:6]
	if e.Icon == "" {
		e.Icon = "🎉"
	}
	st.Events = append(st.Events, &e)
	return e, nil
}

func (a *API) AdminConfig(r *http.Request, st *models.State) (any, error) {
	var c models.Config
	if err := decode(r, &c); err != nil {
		return nil, err
	}
	if len(c.LoginRewards) != 7 || c.RewardScale < 10 || c.RewardScale > 300 || c.ChestHours < 1 {
		return nil, &services.Err{Code: 400, Msg: "Configuração inválida."}
	}
	st.Config = c
	return c, nil
}
