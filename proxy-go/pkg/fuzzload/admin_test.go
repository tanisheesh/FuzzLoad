package fuzzload

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestNewProxyRejectsUnknownAlgorithm(t *testing.T) {
	_, err := NewProxy(Config{Algorithm: "bogus", Upstreams: DefaultClusterSpecs()})
	if err == nil {
		t.Fatal("expected an error for an unknown algorithm")
	}
}

func TestUpdateWeightsEndpointValidatesInput(t *testing.T) {
	p, err := NewProxy(Config{Upstreams: DefaultClusterSpecs()})
	if err != nil {
		t.Fatal(err)
	}
	cases := []struct {
		name, method, body string
		want               int
	}{
		{"valid", http.MethodPost, `{"algorithm":"round_robin"}`, http.StatusOK},
		{"weights only", http.MethodPost, `{"weights":{"node-1":0.9}}`, http.StatusOK},
		{"unknown algorithm", http.MethodPost, `{"algorithm":"bogus"}`, http.StatusBadRequest},
		{"malformed json", http.MethodPost, `{`, http.StatusBadRequest},
		{"wrong method", http.MethodGet, ``, http.StatusMethodNotAllowed},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(tc.method, "/api/weights", strings.NewReader(tc.body))
			req.RemoteAddr = "127.0.0.1:5000"
			rec := httptest.NewRecorder()
			p.ControlMux().ServeHTTP(rec, req)
			if rec.Code != tc.want {
				t.Fatalf("expected %d, got %d (%s)", tc.want, rec.Code, rec.Body.String())
			}
		})
	}
	if p.Algorithm() != AlgoRoundRobin {
		t.Fatalf("rejected updates must not change the algorithm, got %q", p.Algorithm())
	}
}

func TestIsAdminAuthorizedWithoutToken(t *testing.T) {
	t.Setenv("FUZZLOAD_ADMIN_TOKEN", "")
	p, err := NewProxy(Config{Upstreams: DefaultClusterSpecs()})
	if err != nil {
		t.Fatal(err)
	}
	cases := []struct {
		name, remote, origin string
		want                 bool
	}{
		{"loopback v4", "127.0.0.1:4000", "", true},
		{"loopback v6", "[::1]:4000", "", true},
		{"local dashboard", "127.0.0.1:4000", "http://localhost:3000", true},
		{"cross-site page", "127.0.0.1:4000", "https://evil.example", false},
		{"opaque origin", "127.0.0.1:4000", "null", false},
		{"remote caller", "10.0.0.8:4000", "", false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/weights", nil)
			req.RemoteAddr = tc.remote
			if tc.origin != "" {
				req.Header.Set("Origin", tc.origin)
			}
			if got := p.IsAdminAuthorized(req); got != tc.want {
				t.Fatalf("expected %v, got %v", tc.want, got)
			}
		})
	}
}

func TestClientDisconnectDoesNotTripCircuit(t *testing.T) {
	release := make(chan struct{})
	srv := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { <-release }))
	defer srv.Close()
	defer close(release)

	p, err := NewProxy(Config{
		Upstreams: []UpstreamSpec{{ID: "slow", URL: srv.URL}},
		Health:    HealthConfig{FailureThreshold: 1, Cooldown: time.Minute},
	})
	if err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 3; i++ {
		ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
		time.AfterFunc(20*time.Millisecond, cancel)
		p.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(http.MethodGet, "/", nil).WithContext(ctx))
	}
	node := p.Nodes()[0]
	if got := node.ErrorsCount.Load(); got != 0 {
		t.Fatalf("client disconnects must not count as upstream errors, got %d", got)
	}
	if p.SelectUpstream() == nil {
		t.Fatal("client disconnects must not open the circuit")
	}
	if got := node.ActiveConnections.Load(); got != 0 {
		t.Fatalf("expected no leaked active connections, got %d", got)
	}
}
