#!/usr/bin/env bash

# ==========================================================
# Carvus Agent Installer
# https://carvus-agent.vercel.app
# ==========================================================

set -euo pipefail

PACKAGE="carvus-agent"
MIN_NODE_MAJOR=18

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

banner() {
cat << "EOF"

 ██████╗ █████╗ ██████╗ ██╗   ██╗██╗   ██╗███████╗
██╔════╝██╔══██╗██╔══██╗██║   ██║██║   ██║██╔════╝
██║     ███████║██████╔╝██║   ██║██║   ██║███████╗
██║     ██╔══██║██╔══██╗╚██╗ ██╔╝██║   ██║╚════██║
╚██████╗██║  ██║██║  ██║ ╚████╔╝ ╚██████╔╝███████║
 ╚═════╝╚═╝  ╚═╝╚═╝  ╚═╝  ╚═══╝   ╚═════╝ ╚══════╝

              CARVUS AGENT INSTALLER

EOF
}

check_node() {
    info "Checking Node.js..."

    if ! command -v node >/dev/null 2>&1; then
        error "Node.js is not installed."
        echo
        echo "Download Node.js:"
        echo "https://nodejs.org"
        exit 1
    fi

    NODE_MAJOR=$(node -v | cut -d'.' -f1 | tr -d 'v')

    if [ "$NODE_MAJOR" -lt "$MIN_NODE_MAJOR" ]; then
        error "Node.js 18+ is required."
        exit 1
    fi

    info "Node.js $(node -v) detected"
}

check_npm() {
    info "Checking npm..."

    if ! command -v npm >/dev/null 2>&1; then
        error "npm is not installed."
        exit 1
    fi

    info "npm $(npm -v) detected"
}

install_carvus() {
    info "Installing Carvus Agent..."

    npm install -g "$PACKAGE" --loglevel=error

    info "Installation complete"
}

verify() {
    info "Verifying installation..."

    if command -v carvus >/dev/null 2>&1; then
        echo
        carvus --version || true
        echo
        info "Carvus Agent installed successfully"
    else
        error "Carvus command not found in PATH."
        echo
        echo "Restart your terminal and try:"
        echo "carvus"
        exit 1
    fi
}

finish() {
cat << "EOF"

==================================================

🎉 Carvus Agent Installed Successfully

Run:

    carvus

Check Version:

    carvus --version

Website:

    https://carvus-agent.vercel.app

==================================================

EOF
}

main() {
    banner
    check_node
    check_npm
    install_carvus
    verify
    finish
}

main "$@"