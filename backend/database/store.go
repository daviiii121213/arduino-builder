// Package database provides the persistence layer.
//
// DEVELOPMENT STORAGE: the active implementation (JSONStore) keeps the whole state in memory
// and snapshots it to a JSON file after each mutation. It is intentionally behind the Store
// interface so a PostgreSQL implementation (see schema.sql) can replace it without touching
// handlers or services.
package database

import (
	"encoding/json"
	"os"
	"sync"
	"time"

	"virtualbet/models"
)

type Store interface {
	// Read runs fn with a read lock over the state.
	Read(fn func(s *models.State))
	// Write runs fn with an exclusive lock and persists the state if fn returns nil.
	Write(fn func(s *models.State) error) error
}

type JSONStore struct {
	mu    sync.RWMutex
	path  string
	state *models.State
}

func NewJSONStore(path string) (*JSONStore, error) {
	st := &JSONStore{path: path}
	if b, err := os.ReadFile(path); err == nil {
		var s models.State
		if err := json.Unmarshal(b, &s); err != nil {
			return nil, err
		}
		st.state = &s
	} else {
		st.state = Seed()
		if err := st.persist(); err != nil {
			return nil, err
		}
	}
	return st, nil
}

func (j *JSONStore) Read(fn func(s *models.State)) {
	j.mu.RLock()
	defer j.mu.RUnlock()
	fn(j.state)
}

func (j *JSONStore) Write(fn func(s *models.State) error) error {
	j.mu.Lock()
	defer j.mu.Unlock()
	if err := fn(j.state); err != nil {
		return err
	}
	return j.persist()
}

func (j *JSONStore) persist() error {
	b, err := json.MarshalIndent(j.state, "", " ")
	if err != nil {
		return err
	}
	tmp := j.path + ".tmp"
	if err := os.WriteFile(tmp, b, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, j.path)
}

// Seed returns the initial catalogue: shop, codes, missions, events and leaderboard bots.
func Seed() *models.State {
	now := time.Now()
	far := now.AddDate(1, 0, 0)
	s := &models.State{
		Players: map[string]*models.Player{}, Tokens: map[string]string{},
		Codes: map[string]*models.PromoCode{}, GamesPlayed: map[string]int{},
		Config: models.Config{LoginRewards: []int{50, 75, 100, 150, 200, 300, 500},
			ChestPoints: 100, ChestXP: 60, ChestHours: 4, BirthdayPoints: 1000, RewardScale: 100},
	}
	b := func(id, name, cat string, price int, rar, icon, desc string) *models.ShopItem {
		return &models.ShopItem{ID: id, Name: name, Category: cat, Price: price, Rarity: rar, Icon: icon, Desc: desc, Active: true}
	}
	boost := func(id, name string, price int, rar, kind string, mult, mins int) *models.ShopItem {
		it := b(id, name, "XP Boosters", price, rar, "⚡", "")
		it.BoostKind, it.BoostMult, it.BoostMins = kind, mult, mins
		if kind == "xp" {
			it.Desc = "Multiplica o XP ganho por " + itoa(mult) + "x durante " + itoa(mins) + " min."
		} else {
			it.Icon = "💠"
			it.Desc = "Multiplica pontos ganhos em desafios por " + itoa(mult) + "x durante " + itoa(mins) + " min."
		}
		return it
	}
	s.Shop = []*models.ShopItem{
		boost("xp2", "XP Boost 2x", 300, "Common", "xp", 2, 15),
		boost("xp3", "XP Boost 3x", 600, "Rare", "xp", 3, 15),
		boost("xp4", "XP Boost 4x", 1000, "Epic", "xp", 4, 10),
		boost("xp5", "XP Boost 5x", 1600, "Legendary", "xp", 5, 10),
		boost("pt2", "Pontos 2x", 400, "Common", "points", 2, 15),
		boost("pt3", "Pontos 3x", 800, "Rare", "points", 3, 10),
		boost("pt4", "Pontos 4x", 1300, "Epic", "points", 4, 10),
		boost("pt5", "Pontos 5x", 1900, "Epic", "points", 5, 5),
		boost("pt10", "Pontos 10x", 3500, "Legendary", "points", 10, 5),
		b("cos_neon", "Trilha Neon", "Cosmetic Items", 250, "Common", "✨", "Brilho neon no seu cartão de perfil."),
		b("cos_crown", "Coroa Dourada", "Cosmetic Items", 900, "Epic", "👑", "Uma coroa exibida ao lado do seu nome."),
		b("frame_purple", "Moldura Ametista", "Profile Frames", 350, "Rare", "🟪", "Moldura roxa com brilho."),
		b("frame_gold", "Moldura Dourada", "Profile Frames", 1200, "Legendary", "🟨", "Moldura de ouro animada."),
		b("av_robot", "Avatar Robô", "Avatars", 200, "Common", "🤖", "Avatar robótico."),
		b("av_dragon", "Avatar Dragão", "Avatars", 700, "Epic", "🐉", "Avatar dragão lendário."),
		b("av_alien", "Avatar Alien", "Avatars", 450, "Rare", "👽", "Avatar de outro mundo."),
		b("t_legend", "Título: Lenda do Arcade", "Titles", 800, "Epic", "🏆", "Exibe o título Lenda do Arcade."),
		b("t_strat", "Título: Estrategista", "Titles", 300, "Rare", "🧠", "Exibe o título Estrategista."),
		b("fx_confetti", "Efeito Confete", "Visual Effects", 400, "Rare", "🎉", "Confete extra ao ganhar recompensas."),
		b("fx_stars", "Efeito Estelar", "Visual Effects", 650, "Epic", "🌟", "Partículas estelares no painel."),
	}
	bundle := b("bundle_start", "Pacote Iniciante", "Special Bundles", 900, "Epic", "🎁", "Avatar Robô + Moldura Ametista + XP Boost 2x (conteúdo fixo).")
	bundle.Bundle = []string{"av_robot", "frame_purple"}
	bundle.BoostKind, bundle.BoostMult, bundle.BoostMins = "xp", 2, 15
	s.Shop = append(s.Shop, bundle)

	s.Codes["BEMVINDO"] = &models.PromoCode{Code: "BEMVINDO", Points: 500, ExpiresAt: far, Active: true}
	s.Codes["DEVGENIUS"] = &models.PromoCode{Code: "DEVGENIUS", Points: 750, ExpiresAt: far, MaxUses: 1000, Active: true}
	s.Codes["XPBOOST"] = &models.PromoCode{Code: "XPBOOST", BoostKind: "xp", BoostMult: 2, BoostMins: 30, ExpiresAt: far, Active: true}
	s.Codes["EXPIRADO"] = &models.PromoCode{Code: "EXPIRADO", Points: 100, ExpiresAt: now.AddDate(0, 0, -1), Active: true}

	s.Missions = []*models.Mission{
		{ID: "d_play3", Type: "daily", Title: "Jogue 3 desafios", Metric: "plays", Goal: 3, Points: 150, XP: 50, Active: true},
		{ID: "d_win2", Type: "daily", Title: "Vença 2 desafios", Metric: "wins", Goal: 2, Points: 200, XP: 80, Active: true},
		{ID: "d_earn300", Type: "daily", Title: "Ganhe 300 pontos em jogos", Metric: "earned", Goal: 300, Points: 150, XP: 60, Active: true},
		{ID: "w_play20", Type: "weekly", Title: "Jogue 20 desafios", Metric: "plays", Goal: 20, Points: 800, XP: 300, Active: true},
		{ID: "w_distinct5", Type: "weekly", Title: "Experimente 5 jogos diferentes", Metric: "distinct", Goal: 5, Points: 600, XP: 250, Active: true},
		{ID: "s_level5", Type: "special", Title: "Alcance o nível 5", Metric: "level", Goal: 5, Points: 1000, XP: 0, Active: true},
		{ID: "s_redeem", Type: "special", Title: "Resgate um código promocional", Metric: "redeem", Goal: 1, Points: 200, XP: 100, Active: true},
	}
	s.Events = []*models.Event{
		{ID: "ev1", Title: "Semana do Reflexo", Desc: "Recordes de reflexo valem conquistas especiais.", Start: now.AddDate(0, 0, -2), End: now.AddDate(0, 0, 5), Icon: "⚡"},
		{ID: "ev2", Title: "Torneio da Memória", Desc: "Ranking semanal focado no Memory Challenge.", Start: now.AddDate(0, 0, 3), End: now.AddDate(0, 0, 10), Icon: "🧠"},
		{ID: "ev3", Title: "Festival Neon", Desc: "Itens cosméticos neon em destaque na loja.", Start: now.AddDate(0, 0, -10), End: now.AddDate(0, 0, 20), Icon: "🌈"},
	}
	bots := []struct {
		n, a  string
		p, xp int
	}{{"NeonViper", "🐍", 8200, 5200}, {"PixelQueen", "👸", 6900, 4100}, {"ByteKnight", "🛡️", 5400, 3300}, {"LunaArcade", "🌙", 4100, 2500}, {"ZeroLag", "🎯", 2600, 1500}}
	for i, bt := range bots {
		id := "bot" + itoa(i)
		s.Players[id] = &models.Player{ID: id, Name: bt.n, Avatar: bt.a, Points: bt.p, XP: bt.xp, WeeklyPoints: bt.p / 4,
			Bot: true, Achievements: map[string]time.Time{"first_win": now, "wins10": now}, CreatedAt: now}
	}
	return s
}

func itoa(i int) string {
	b, _ := json.Marshal(i)
	return string(b)
}
