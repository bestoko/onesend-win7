// The launcher is built with Go 1.20.14, the last Go release line for Win7.
package main

import (
	"archive/zip"
	_ "embed"
	"errors"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

//go:embed payload.zip
var payload string

var payloadSHA256 string

func main() {
	if err := launch(); err != nil {
		message, _ := syscall.UTF16PtrFromString("OneSend 便携版启动失败。\n\n" + err.Error())
		title, _ := syscall.UTF16PtrFromString("OneSend")
		syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(
			0, uintptr(unsafe.Pointer(message)), uintptr(unsafe.Pointer(title)), 0x10)
		os.Exit(1)
	}
}

func launch() error {
	launcher, err := os.Executable()
	if err != nil {
		return err
	}
	cache, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	cache = filepath.Join(cache, "OneSend", "runtime")
	if err := os.MkdirAll(cache, 0700); err != nil {
		return err
	}
	runtimeDir := filepath.Join(cache, payloadSHA256)
	program := filepath.Join(runtimeDir, "OneSend.exe")
	if _, err := os.Stat(program); errors.Is(err, os.ErrNotExist) {
		if err := install(cache, runtimeDir, program); err != nil {
			return err
		}
	} else if err != nil {
		return err
	}

	if err := os.Setenv("ONESEND_PORTABLE_HOME", filepath.Dir(launcher)); err != nil {
		return err
	}
	command := exec.Command(program, os.Args[1:]...)
	command.Dir = runtimeDir
	return command.Start()
}

func install(cache, destination, program string) error {
	staging, err := os.MkdirTemp(cache, ".extract-")
	if err != nil {
		return err
	}
	defer os.RemoveAll(staging)
	bundle, err := zip.NewReader(strings.NewReader(payload), int64(len(payload)))
	if err != nil {
		return err
	}
	for _, member := range bundle.File {
		if err := extract(staging, member); err != nil {
			return err
		}
	}
	if _, err := os.Stat(filepath.Join(staging, "OneSend.exe")); err != nil {
		return err
	}
	if err := os.Rename(staging, destination); err != nil {
		// A second launch may have finished extracting while we were working.
		if _, statErr := os.Stat(program); statErr != nil {
			return err
		}
	}
	return nil
}

func extract(root string, member *zip.File) error {
	name := filepath.FromSlash(member.Name)
	if !filepath.IsLocal(name) || strings.ContainsAny(name, ":") {
		return fmt.Errorf("invalid archive path %q", name)
	}
	target := filepath.Join(root, name)
	if member.FileInfo().IsDir() {
		return os.MkdirAll(target, 0700)
	}
	if !member.Mode().IsRegular() {
		return fmt.Errorf("unsupported archive entry %q", name)
	}
	if err := os.MkdirAll(filepath.Dir(target), 0700); err != nil {
		return err
	}
	source, err := member.Open()
	if err != nil {
		return err
	}
	defer source.Close()
	output, err := os.OpenFile(target, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	_, copyErr := io.Copy(output, source)
	return errors.Join(copyErr, output.Close())
}
