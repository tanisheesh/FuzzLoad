package fuzzload

import (
	"crypto/subtle"
	"encoding/json"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const maxAdminBodyBytes = 1 << 20

// IsAdminAuthorized reports whether r may call mutating control endpoints. With an admin token it
// requires the matching bearer token. Without one it accepts only loopback callers, and rejects
// browser requests sent by a non-loopback page (CSRF against a developer's local proxy).
func (p *Proxy) IsAdminAuthorized(r *http.Request) bool {
	if p.adminToken != "" {
		expected := "Bearer " + p.adminToken
		return subtle.ConstantTimeCompare([]byte(r.Header.Get("Authorization")), []byte(expected)) == 1
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		host = r.RemoteAddr
	}
	if host != "" && !isLoopbackHost(host) {
		return false
	}
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}
	parsed, err := url.Parse(origin)
	return err == nil && isLoopbackHost(parsed.Hostname())
}

func isLoopbackHost(host string) bool {
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

// AdminHandler exposes only the control and observability routes (/healthz, /metrics,
// /api/telemetry, /api/weights, /api/chaos) so operators can mount them on a separate
// internal port away from the public proxy listener.
func (p *Proxy) AdminHandler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status":    "ok",
			"algorithm": p.Algorithm(),
			"nodes":     len(p.nodes),
		})
	})
	mux.HandleFunc("/metrics", p.HandlePrometheusMetrics)
	mux.HandleFunc("/api/telemetry", p.handleTelemetry)
	mux.HandleFunc("/api/weights", func(w http.ResponseWriter, r *http.Request) {
		if !p.IsAdminAuthorized(r) {
			http.Error(w, "unauthorized admin request", http.StatusUnauthorized)
			return
		}
		p.handleUpdateWeights(w, r)
	})
	mux.HandleFunc("/api/chaos", func(w http.ResponseWriter, r *http.Request) {
		if !p.IsAdminAuthorized(r) {
			http.Error(w, "unauthorized admin request", http.StatusUnauthorized)
			return
		}
		p.handleChaos(w, r)
	})
	return mux
}

// ControlMux returns an HTTP handler exposing both data-plane proxying and authorized
// control-plane endpoints on a single port (POST /api/weights and POST /api/chaos require
// Bearer FUZZLOAD_ADMIN_TOKEN or loopback origin).
func (p *Proxy) ControlMux() http.Handler {
	admin := p.AdminHandler()
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusOK)
			return
		}

		switch r.URL.Path {
		case "/healthz", "/metrics", "/api/telemetry", "/api/weights", "/api/chaos":
			admin.ServeHTTP(w, r)
			return
		default:
			p.ServeHTTP(w, r)
		}
	})
}

func (p *Proxy) handleTelemetry(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"algorithm": p.Algorithm(),
		"nodes":     p.TelemetrySnapshots(),
		"timestamp": time.Now().UnixMilli(),
	})
}

func (p *Proxy) handleUpdateWeights(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var payload struct {
		Algorithm string             `json:"algorithm"`
		Weights   map[string]float64 `json:"weights"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxAdminBodyBytes)).Decode(&payload); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if payload.Algorithm != "" && !IsValidAlgorithm(payload.Algorithm) {
		http.Error(w, "unknown algorithm", http.StatusBadRequest)
		return
	}
	p.UpdateWeights(payload.Algorithm, payload.Weights)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"status":    "updated",
		"algorithm": p.Algorithm(),
	})
}

func (p *Proxy) handleChaos(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var payload struct {
		NodeID string     `json:"node_id"`
		Chaos  ChaosState `json:"chaos"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxAdminBodyBytes)).Decode(&payload); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if !p.SetNodeChaos(payload.NodeID, payload.Chaos) {
		http.Error(w, "unknown node_id", http.StatusNotFound)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]string{"status": "chaos_updated"})
}
