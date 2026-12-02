// Package models holds the data types shared by the VIRTUAL BET backend.
// All "points" are fictional: they have no monetary value and can never be bought or withdrawn.
package models

import "time"

type Activity struct {
	At   time.Time `json:"at"`
	Text string    `json:"text"`
}

type GameStat struct {
	Plays  int `json:"plays"`
	Wins   int `json:"wins"`
	Best   int `json:"best"`
	Earned int `json:"earned"`
}

type Booster struct {
	Kind       string    `json:"kind"` // "xp" or "points"
	Multiplier int       `json:"multiplier"`
	ExpiresAt  time.Time `json:"expiresAt"`
	Source     string    `json:"source"`
}

type MissionProgress struct {
	Progress int    `json:"progress"`
	Claimed  bool   `json:"claimed"`
	Period   string `json:"period"`
}

type Settings struct {
	Sound        bool   `json:"sound"`
	Volume       int    `json:"volume"`
	Theme        string `json:"theme"` // "purple" | "gold" | "contrast"
	ReduceMotion bool   `json:"reduceMotion"`
	LargeText    bool   `json:"largeText"`
}

type Player struct {
	ID              string                      `json:"id"`
	Name            string                      `json:"name"`
	Token           string                      `json:"-"`
	Avatar          string                      `json:"avatar"`
	Title           string                      `json:"title"`
	Frame           string                      `json:"frame"`
	Effect          string                      `json:"effect"`
	Points          int                         `json:"points"`
	XP              int                         `json:"xp"`
	WeeklyPoints    int                         `json:"weeklyPoints"`
	WeekKey         string                      `json:"weekKey"`
	Owned           []string                    `json:"owned"`
	Stats           map[string]*GameStat        `json:"stats"`
	Achievements    map[string]time.Time        `json:"achievements"`
	Activity        []Activity                  `json:"activity"`
	Boosters        []Booster                   `json:"boosters"`
	Missions        map[string]*MissionProgress `json:"missions"`
	MissionHistory  []Activity                  `json:"missionHistory"`
	Redeemed        map[string]time.Time        `json:"redeemed"`
	LastLoginDay    string                      `json:"lastLoginDay"`
	Streak          int                         `json:"streak"`
	LoginClaimedDay string                      `json:"loginClaimedDay"`
	ChestReadyAt    time.Time                   `json:"chestReadyAt"`
	Birthday        string                      `json:"birthday"` // MM-DD
	BirthdayYear    int                         `json:"birthdayYear"`
	Combo           int                         `json:"combo"`
	LastPlayAt      time.Time                   `json:"-"`
	Friends         []string                    `json:"friends"`
	Settings        Settings                    `json:"settings"`
	Banned          bool                        `json:"banned"`
	CreatedAt       time.Time                   `json:"createdAt"`
	Bot             bool                        `json:"bot"`
}

type ShopItem struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Category string `json:"category"`
	Price    int    `json:"price"`
	Rarity   string `json:"rarity"`
	Icon     string `json:"icon"`
	Desc     string `json:"desc"`
	Active   bool   `json:"active"`
	// Booster fields (only for XP Boosters / bundles)
	BoostKind   string   `json:"boostKind,omitempty"`
	BoostMult   int      `json:"boostMult,omitempty"`
	BoostMins   int      `json:"boostMins,omitempty"`
	Bundle      []string `json:"bundle,omitempty"`
	BonusPoints int      `json:"bonusPoints,omitempty"`
}

type PromoCode struct {
	Code      string    `json:"code"`
	Points    int       `json:"points"`
	BoostKind string    `json:"boostKind,omitempty"`
	BoostMult int       `json:"boostMult,omitempty"`
	BoostMins int       `json:"boostMins,omitempty"`
	ItemID    string    `json:"itemId,omitempty"`
	ExpiresAt time.Time `json:"expiresAt"`
	MaxUses   int       `json:"maxUses"`
	Uses      int       `json:"uses"`
	Active    bool      `json:"active"`
}

type Mission struct {
	ID     string `json:"id"`
	Type   string `json:"type"` // daily | weekly | special
	Title  string `json:"title"`
	Metric string `json:"metric"` // plays | wins | earned | distinct | level | redeem
	Goal   int    `json:"goal"`
	Points int    `json:"points"`
	XP     int    `json:"xp"`
	Active bool   `json:"active"`
}

type Event struct {
	ID    string    `json:"id"`
	Title string    `json:"title"`
	Desc  string    `json:"desc"`
	Start time.Time `json:"start"`
	End   time.Time `json:"end"`
	Icon  string    `json:"icon"`
}

type Config struct {
	LoginRewards   []int `json:"loginRewards"`
	ChestPoints    int   `json:"chestPoints"`
	ChestXP        int   `json:"chestXp"`
	ChestHours     int   `json:"chestHours"`
	BirthdayPoints int   `json:"birthdayPoints"`
	RewardScale    int   `json:"rewardScale"` // percent applied to game rewards
}

type State struct {
	Players     map[string]*Player    `json:"players"`
	Shop        []*ShopItem           `json:"shop"`
	Codes       map[string]*PromoCode `json:"codes"`
	Missions    []*Mission            `json:"missions"`
	Events      []*Event              `json:"events"`
	Config      Config                `json:"config"`
	Tokens      map[string]string     `json:"tokens"` // token -> player id
	GamesPlayed map[string]int        `json:"gamesPlayed"`
}
