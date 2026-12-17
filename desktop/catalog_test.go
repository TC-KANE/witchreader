package main

import (
	"io/fs"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

func TestCatalog(t *testing.T) {
	root := t.TempDir()
	for _, name := range []string{"a.PDF", "b.epub", "c.txt", "d.FB2", "e.mobi", "f.log", ".hidden.pdf", "ignore.pdf"} {
		if err := os.WriteFile(filepath.Join(root, name), []byte(name), 0600); err != nil {
			t.Fatal(err)
		}
	}
	c := catalog{roots: func() []string { return []string{root} }, exclude: func(_ string, d fs.DirEntry) bool { return d.Name() == "ignore.pdf" }}
	request := func(path, key string, code int) string {
		t.Helper()
		r := httptest.NewRequest("POST", "http://localhost/scan/"+path, nil)
		r.Header.Set("Origin", "http://localhost")
		r.Header.Set("X-Reader", key)
		w := httptest.NewRecorder()
		c.serve(w, r, "test")
		if w.Code != code {
			t.Fatal(path, w.Code)
		}
		return w.Body.String()
	}
	request("start", "wrong", 404)
	id := strings.TrimSpace(request("start", "test", 200))
	page := ""
	for n := 0; n < 100; n++ {
		page = request("page?id="+id+"&index=0", "test", 200)
		if strings.Contains(page, `"done":true`) {
			break
		}
		time.Sleep(time.Millisecond * 10)
	}
	if strings.Count(page, `"index":`) != 5 || !strings.Contains(page, "a.PDF") || !strings.Contains(page, "b.epub") {
		t.Fatal(page)
	}
	request("stop?id="+id, "test", 200)
	if request("read?id="+id+"&index=1", "test", 200) != "b.epub" {
		t.Fatal("wrong selection")
	}
	for _, i := range []int{-1, 5} {
		request("read?id="+id+"&index="+strconv.Itoa(i), "test", 404)
	}
	request("read?id="+id+"&index=../c.txt", "test", 404)
	request("clear?id="+id, "test", 200)
	request("read?id="+id+"&index=1", "test", 404)
}
