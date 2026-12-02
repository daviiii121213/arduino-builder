package main

import (
	"log"
	"net/http"
	"os"

	"virtualbet/database"
	"virtualbet/handlers"
	"virtualbet/routes"
)

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func main() {
	addr := env("ADDR", ":8080")
	db, err := database.NewJSONStore(env("DATA_FILE", "data.json"))
	if err != nil {
		log.Fatal(err)
	}
	admin := os.Getenv("ADMIN_TOKEN")
	if admin == "" {
		log.Println("AVISO: ADMIN_TOKEN não definido — rotas administrativas desativadas.")
	}
	api := &handlers.API{DB: db, AdminToken: admin}
	log.Printf("VIRTUAL BET em http://localhost%s", addr)
	log.Fatal(http.ListenAndServe(addr, routes.New(api, env("FRONTEND_DIR", "../frontend"))))
}
