package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"sync/atomic"
	"time"

	"github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload"
)

const maxLoadGenRPS = 1500

// startBackgroundLoadGen optionally generates real HTTP requests through the local Go proxy
// so live socket telemetry flows continuously into the Python ANFIS + GP control plane.
func startBackgroundLoadGen(ctx context.Context, proxyURL string, rpsTarget *atomic.Int64) {
	client := &http.Client{
		Timeout: 2 * time.Second,
		Transport: &http.Transport{
			MaxIdleConns:        128,
			MaxIdleConnsPerHost: 128,
		},
	}

	go func() {
		ticker := time.NewTicker(50 * time.Millisecond) // 20 batches/sec
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				rps := rpsTarget.Load()
				if rps <= 0 {
					continue
				}
				batch := int(rps / 20)
				if batch < 1 {
					batch = 1
				}
				if batch > 40 {
					batch = 40
				}
				for i := 0; i < batch; i++ {
					go func() {
						req, err := http.NewRequestWithContext(ctx, http.MethodGet, proxyURL+"/work", nil)
						if err != nil {
							return
						}
						resp, err := client.Do(req)
						if err != nil {
							return
						}
						_, _ = io.Copy(io.Discard, resp.Body)
						_ = resp.Body.Close()
					}()
				}
			}
		}
	}()
}

// handleLoadGen serves GET /api/loadgen (current rate) and the admin-only POST that changes it.
func handleLoadGen(proxy *fuzzload.Proxy, rps *atomic.Int64, w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"rps": rps.Load()})
	case http.MethodPost:
		if !proxy.IsAdminAuthorized(r) {
			http.Error(w, "unauthorized admin request", http.StatusUnauthorized)
			return
		}
		var body struct {
			RPS int64 `json:"rps"`
		}
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<10)).Decode(&body); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}
		next := min(max(body.RPS, 0), maxLoadGenRPS)
		rps.Store(next)
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"status": "updated", "rps": next})
	default:
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
	}
}
