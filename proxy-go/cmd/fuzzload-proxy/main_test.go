package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/tanisheesh/FuzzLoad/proxy-go/pkg/fuzzload"
)

func TestLoadUpstreams(t *testing.T) {
	specs, _, err := loadUpstreams("", "http://a:1, http://b:2", "3,1")
	if err != nil {
		t.Fatal(err)
	}
	if len(specs) != 2 || specs[1].URL != "http://b:2" || specs[0].InitialWeight != 3 {
		t.Fatalf("unexpected specs: %+v", specs)
	}

	defaults, _, err := loadUpstreams("", "", "")
	if err != nil || len(defaults) != 4 {
		t.Fatalf("expected the default 4-node cluster, got %d (%v)", len(defaults), err)
	}

	path := filepath.Join(t.TempDir(), "fuzzload.config.json")
	if err := os.WriteFile(path, []byte(`{"policy":"round_robin","upstreams":[{"url":"http://c:3"}]}`), 0o600); err != nil {
		t.Fatal(err)
	}
	fromFile, policy, err := loadUpstreams(path, "", "")
	if err != nil || policy != "round_robin" || len(fromFile) != 1 {
		t.Fatalf("unexpected config result: %+v %q %v", fromFile, policy, err)
	}
	if _, _, err := loadUpstreams(filepath.Join(t.TempDir(), "missing.json"), "", ""); err == nil {
		t.Fatal("expected an error for a missing config file")
	}
}

func TestEnvFirst(t *testing.T) {
	t.Setenv("POLICY", "")
	t.Setenv("FUZZLOAD_POLICY", "round_robin")
	if got := envFirst("POLICY", "FUZZLOAD_POLICY"); got != "round_robin" {
		t.Fatalf("expected fallback to FUZZLOAD_POLICY, got %q", got)
	}
}

func TestHandleLoadGen(t *testing.T) {
	proxy, err := fuzzload.NewProxy(fuzzload.Config{Upstreams: fuzzload.DefaultClusterSpecs(), AdminToken: "test-token"})
	if err != nil {
		t.Fatal(err)
	}
	var rps atomic.Int64
	post := func(body, auth string) int {
		req := httptest.NewRequest(http.MethodPost, "/api/loadgen", strings.NewReader(body))
		req.Header.Set("Authorization", auth)
		rec := httptest.NewRecorder()
		handleLoadGen(proxy, &rps, rec, req)
		return rec.Code
	}
	if code := post(`{"rps":50}`, ""); code != http.StatusUnauthorized || rps.Load() != 0 {
		t.Fatalf("expected 401 and an unchanged rate, got %d rps=%d", code, rps.Load())
	}
	if code := post(`{"rps":99999}`, "Bearer test-token"); code != http.StatusOK || rps.Load() != maxLoadGenRPS {
		t.Fatalf("expected the rate clamped to %d, got %d rps=%d", maxLoadGenRPS, code, rps.Load())
	}
	if code := post(`nope`, "Bearer test-token"); code != http.StatusBadRequest {
		t.Fatalf("expected 400 for malformed JSON, got %d", code)
	}
}
