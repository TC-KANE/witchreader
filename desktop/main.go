//go:build windows

package main

import (
	"crypto/rand"
	_ "embed"
	"encoding/hex"
	webview "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
	"io/fs"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

//go:embed WitchReader.html
var page []byte

//go:embed notices.txt
var notices []byte

func alert(text string) {
	title, _ := windows.UTF16PtrFromString("WitchReader")
	message, _ := windows.UTF16PtrFromString(text)
	windows.MessageBox(0, message, title, 0x30)
}

func sources() []string {
	var roots []string
	mask, _ := windows.GetLogicalDrives()
	for i := 0; i < 26; i++ {
		if mask&(1<<i) == 0 {
			continue
		}
		root := string(rune('A'+i)) + ":\\"
		drive, _ := windows.UTF16PtrFromString(root)
		kind := windows.GetDriveType(drive)
		if kind == 2 || kind == 3 {
			roots = append(roots, root)
		}
	}
	return roots
}
func exclude(path string, d fs.DirEntry) bool {
	if d.IsDir() {
		switch strings.ToLower(d.Name()) {
		case "windows", "program files", "program files (x86)", "programdata", "appdata", "$recycle.bin", "system volume information", "node_modules":
			return true
		}
	}
	p, err := windows.UTF16PtrFromString(path)
	if err != nil {
		return true
	}
	a, err := windows.GetFileAttributes(p)
	return err != nil || a&(windows.FILE_ATTRIBUTE_REPARSE_POINT|windows.FILE_ATTRIBUTE_SYSTEM|windows.FILE_ATTRIBUTE_HIDDEN|windows.FILE_ATTRIBUTE_OFFLINE) != 0
}
func main() {
	runtime.LockOSThread()
	root := os.Getenv("LOCALAPPDATA")
	if root == "" {
		alert("No se encontró la carpeta local del usuario.")
		return
	}
	const address = "127.0.0.1:47861"
	ln, err := net.Listen("tcp4", address)
	if err != nil {
		alert("WitchReader ya está abierto o el puerto local está ocupado.")
		return
	}
	defer ln.Close()
	var key [32]byte
	if _, err := rand.Read(key[:]); err != nil {
		return
	}
	secret := hex.EncodeToString(key[:])
	library := &catalog{roots: sources, exclude: exclude}
	server := http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != address {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		if (r.URL.Path == "/updates" || r.URL.Path == "/dictionary") && r.Method == "POST" && r.Header.Get("X-Reader") == secret && r.Header.Get("Origin") == "http://"+address {
			target := "https://github.com/TC-KANE/witchreader/releases/latest"
			if r.URL.Path == "/dictionary" {
				word := r.URL.Query().Get("q")
				if len(word) < 1 || len(word) > 320 {
					w.WriteHeader(400)
					return
				}
				target = "https://dle.rae.es/" + url.PathEscape(word)
			}
			href, _ := windows.UTF16PtrFromString(target)
			if windows.ShellExecute(0, nil, href, nil, nil, 1) != nil {
				w.WriteHeader(500)
				return
			}
			w.WriteHeader(204)
			return
		}
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if strings.HasPrefix(r.URL.Path, "/scan/") {
			library.serve(w, r, secret)
			return
		}
		if r.Method != "GET" {
			http.NotFound(w, r)
			return
		}
		switch r.URL.Path {
		case "/":
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Write(page)
		case "/licenses":
			w.Header().Set("Content-Type", "text/plain; charset=utf-8")
			w.Write(notices)
		default:
			http.NotFound(w, r)
		}
	})}
	go server.Serve(ln)
	defer server.Close()
	win := webview.NewWithOptions(webview.WebViewOptions{DataPath: filepath.Join(root, "THE COVENANT", "WitchReader", "Profile"), AutoFocus: true, WindowOptions: webview.WindowOptions{Title: "WitchReader", IconId: 1, Width: 1050, Height: 760, Center: true}})
	if win == nil {
		alert("Instalá Microsoft Edge WebView2 Runtime para abrir WitchReader.")
		return
	}
	defer win.Destroy()
	win.SetSize(340, 420, webview.HintMin)
	win.Init("if(window===top && location.origin==='http://" + address + "'){window.readerScanKey='" + secret + "'}")
	win.Navigate("http://" + address + "/")
	win.Run()
}
