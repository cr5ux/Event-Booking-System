package utils

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
)

func Hash(value string) (string, error) {
	hasher := sha256.New()
	_, _ = hasher.Write([]byte(value))
	return hex.EncodeToString(hasher.Sum(nil)), nil
}

func CheckHash(value, hashed string) bool {
	current, err := Hash(value)
	if err != nil {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(hashed), []byte(current)) == 1
}
