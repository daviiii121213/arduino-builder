// Package routes wires URLs to handlers and serves the frontend.
package routes

import (
	"net/http"

	"virtualbet/handlers"
)

func New(a *handlers.API, frontendDir string) http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /api/health", func(w http.ResponseWriter, r *http.Request) { w.Write([]byte(`{"ok":true}`)) })
	m.HandleFunc("POST /api/register", a.Register)
	m.HandleFunc("GET /api/me", a.Auth(a.Me))
	m.HandleFunc("GET /api/dashboard", a.Auth(a.Dashboard))
	m.HandleFunc("POST /api/daily/claim", a.Auth(a.Action("daily")))
	m.HandleFunc("POST /api/chest/open", a.Auth(a.Action("chest")))
	m.HandleFunc("POST /api/birthday/claim", a.Auth(a.Action("birthday")))
	m.HandleFunc("GET /api/shop", a.Auth(a.Shop))
	m.HandleFunc("POST /api/shop/buy", a.Auth(a.Action("buy")))
	m.HandleFunc("POST /api/equip", a.Auth(a.Action("equip")))
	m.HandleFunc("GET /api/missions", a.Auth(a.Missions))
	m.HandleFunc("POST /api/missions/claim", a.Auth(a.Action("mission")))
	m.HandleFunc("POST /api/redeem", a.Auth(a.Action("redeem")))
	m.HandleFunc("POST /api/games/{game}", a.Auth(a.Game))
	m.HandleFunc("GET /api/leaderboard", a.Auth(a.Leaderboard))
	m.HandleFunc("GET /api/players/{id}", a.Auth(a.Profile))
	m.HandleFunc("POST /api/friends", a.Auth(a.Friend))
	m.HandleFunc("PUT /api/settings", a.Auth(a.Settings))

	m.HandleFunc("GET /api/admin/overview", a.Admin(a.AdminOverview))
	m.HandleFunc("POST /api/admin/player", a.Admin(a.AdminPlayer))
	m.HandleFunc("POST /api/admin/code", a.Admin(a.AdminCode))
	m.HandleFunc("POST /api/admin/shop", a.Admin(a.AdminShop))
	m.HandleFunc("POST /api/admin/mission", a.Admin(a.AdminMission))
	m.HandleFunc("POST /api/admin/event", a.Admin(a.AdminEvent))
	m.HandleFunc("POST /api/admin/config", a.Admin(a.AdminConfig))

	if frontendDir != "" {
		m.Handle("/", http.FileServer(http.Dir(frontendDir)))
	}
	return cors(m)
}

func cors(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(204)
			return
		}
		h.ServeHTTP(w, r)
	})
}
