//go:build windows

package main

import (
	_ "embed"
	webview "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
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
	server := http.Server{ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != address || r.Method != "GET" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("X-Content-Type-Options", "nosniff")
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
	win.Navigate("http://" + address + "/")
	win.Run()
}
