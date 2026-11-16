package main

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"sync"
	"time"
)

// OcrService le o texto de receitas usando ferramentas instaladas no servidor:
//   - PDF com texto: extrai direto (pdftotext, do pacote poppler-utils)
//   - Foto/imagem: OCR local em portugues (tesseract-ocr + tesseract-ocr-por)
//
// Uma leitura por vez, para nao estourar a memoria do servidor.
type OcrService struct {
	mu sync.Mutex
}

func (o *OcrService) ExtractText(ctx context.Context, data []byte, contentType string) (string, error) {
	o.mu.Lock()
	defer o.mu.Unlock()
	ctx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()

	if contentType == "application/pdf" {
		text, err := pdfText(ctx, data)
		if err != nil {
			return "", err
		}
		if len(strings.TrimSpace(text)) < 20 {
			return "", httpErr(http.StatusUnprocessableEntity,
				"Esse PDF parece ser uma imagem digitalizada. Envie uma foto ou print da receita.")
		}
		return strings.TrimSpace(text), nil
	}
	return run(ctx, data, "tesseract", "stdin", "stdout", "-l", "por")
}

func pdfText(ctx context.Context, data []byte) (string, error) {
	f, err := os.CreateTemp("", "receita-*.pdf")
	if err != nil {
		return "", err
	}
	defer os.Remove(f.Name())
	if _, err := f.Write(data); err != nil {
		f.Close()
		return "", err
	}
	f.Close()
	return run(ctx, nil, "pdftotext", "-layout", f.Name(), "-")
}

func run(ctx context.Context, stdin []byte, name string, args ...string) (string, error) {
	cmd := exec.CommandContext(ctx, name, args...)
	if stdin != nil {
		cmd.Stdin = bytes.NewReader(stdin)
	}
	var out bytes.Buffer
	cmd.Stdout = &out
	if err := cmd.Run(); err != nil {
		if errors.Is(err, exec.ErrNotFound) {
			return "", httpErr(http.StatusServiceUnavailable, "Leitura de receitas indisponivel neste servidor ("+name+" nao instalado).")
		}
		return "", httpErr(http.StatusUnprocessableEntity, "Nao foi possivel ler o arquivo enviado.")
	}
	return out.String(), nil
}
