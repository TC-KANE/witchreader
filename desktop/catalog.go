package main

import (
	"context"
	"encoding/json"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
)

type candidate struct {
	Index          int    `json:"index"`
	Name           string `json:"name"`
	Folder         string `json:"folder"`
	Size           int64  `json:"size"`
	root, relative string
}
type catalog struct {
	sync.Mutex
	id      int
	rows    []candidate
	done    bool
	skipped int
	cancel  context.CancelFunc
	roots   func() []string
	exclude func(string, fs.DirEntry) bool
}

func (c *catalog) begin() int {
	c.Lock()
	defer c.Unlock()
	if c.cancel != nil {
		c.cancel()
	}
	ctx, cancel := context.WithCancel(context.Background())
	c.id++
	c.cancel = cancel
	c.rows = nil
	c.done = false
	c.skipped = 0
	go c.scan(ctx, c.id)
	return c.id
}
func (c *catalog) scan(ctx context.Context, id int) {
	for _, root := range c.roots() {
		if ctx.Err() != nil {
			return
		}
		filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
			if ctx.Err() != nil {
				return fs.SkipAll
			}
			if err != nil {
				c.Lock()
				if id == c.id {
					c.skipped++
				}
				c.Unlock()
				return nil
			}
			if path == root {
				return nil
			}
			if strings.HasPrefix(d.Name(), ".") || d.Type()&fs.ModeSymlink != 0 || c.exclude(path, d) {
				if d.IsDir() {
					return fs.SkipDir
				}
				return nil
			}
			if d.IsDir() {
				return nil
			}
			ext := strings.ToLower(filepath.Ext(d.Name()))
			if ext != ".pdf" && ext != ".epub" && ext != ".txt" && ext != ".fb2" && ext != ".mobi" {
				return nil
			}
			info, err := d.Info()
			if err != nil || !info.Mode().IsRegular() {
				return nil
			}
			rel, err := filepath.Rel(root, path)
			if err != nil || !filepath.IsLocal(rel) {
				return nil
			}
			c.Lock()
			defer c.Unlock()
			if id != c.id || ctx.Err() != nil {
				return fs.SkipAll
			}
			c.rows = append(c.rows, candidate{len(c.rows), d.Name(), filepath.Dir(path), info.Size(), root, rel})
			return nil
		})
	}
	c.Lock()
	if id == c.id {
		c.done = true
	}
	c.Unlock()
}

// Only indices issued to this window are accepted. No user-provided file paths.
func (c *catalog) serve(w http.ResponseWriter, r *http.Request, secret string) {
	if r.Method != "POST" || secret == "" || r.Header.Get("X-Reader") != secret || r.Header.Get("Origin") != "http://"+r.Host {
		http.NotFound(w, r)
		return
	}
	q := r.URL.Query()
	w.Header().Set("Content-Type", "application/json")
	if r.URL.Path == "/scan/start" {
		json.NewEncoder(w).Encode(c.begin())
		return
	}
	id, _ := strconv.Atoi(q.Get("id"))
	index, e := strconv.Atoi(q.Get("index"))
	c.Lock()
	if id <= 0 || id != c.id {
		c.Unlock()
		http.NotFound(w, r)
		return
	}
	switch r.URL.Path {
	case "/scan/stop", "/scan/clear":
		c.cancel()
		c.done = true
		if r.URL.Path == "/scan/clear" {
			c.rows = nil
			c.id++
		}
		c.Unlock()
		io.WriteString(w, "true")
		return
	case "/scan/page":
		if e == nil && index >= 0 && index <= len(c.rows) {
			end := index + min(120, len(c.rows)-index)
			data := map[string]any{"items": append([]candidate{}, c.rows[index:end]...), "done": c.done && end == len(c.rows), "skipped": c.skipped}
			c.Unlock()
			json.NewEncoder(w).Encode(data)
			return
		}
	case "/scan/read":
		if e == nil && index >= 0 && index < len(c.rows) {
			row := c.rows[index]
			c.Unlock()
			if row.Size <= 0 || row.Size > 128<<20 {
				http.NotFound(w, r)
				return
			}
			root, err := os.OpenRoot(row.root)
			if err != nil {
				http.NotFound(w, r)
				return
			}
			defer root.Close()
			file, err := root.Open(row.relative)
			if err != nil {
				http.NotFound(w, r)
				return
			}
			defer file.Close()
			info, err := file.Stat()
			if err != nil || !info.Mode().IsRegular() || info.Size() != row.Size {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", "application/octet-stream")
			w.Header().Set("Content-Length", strconv.FormatInt(row.Size, 10))
			io.CopyN(w, file, row.Size)
			return
		}
	}
	c.Unlock()
	http.NotFound(w, r)
}
