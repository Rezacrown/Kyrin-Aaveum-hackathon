# Kyrin / QDay Aevum Workspace. Run `make help` for the list.
SHELL := /bin/bash
.DEFAULT_GOAL := help

AEVUM_RPC ?= https://rpc-test.qday.info
LOCAL_RPC ?= http://127.0.0.1:8545

.PHONY: help install build test check node deploy-local deploy-aevum dev

help: ## Show this list
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  \033[36mmake %-14s\033[0m %s\n", $$1, $$2}'

install: ## Install workspace dependencies
	pnpm install

build: ## Compile contracts and check they are Shanghai-safe
	pnpm --filter contracts compile
	pnpm check:shanghai

test: ## Run Hardhat contract unit, property, and invariant tests
	pnpm --filter contracts test

check: build test ## Run contract compile, Shanghai check, tests, and workspace typecheck
	pnpm -r typecheck

node: ## Start local Hardhat Shanghai EVM node (chainId 31337, 127.0.0.1:8545)
	pnpm --filter contracts node

deploy-local: ## Deploy MockUSD8 and Kyrin contracts to local Hardhat node
	pnpm --filter contracts deploy:local

deploy-aevum: ## Deploy Kyrin contracts to Aevum testnet (needs DEPLOYER_PRIVATE_KEY env)
	@test -n "$(DEPLOYER_PRIVATE_KEY)" || (echo "Set DEPLOYER_PRIVATE_KEY in your environment before deploying to Aevum." && exit 1)
	pnpm --filter contracts deploy:aevum

dev: ## Start the web app on http://localhost:3000
	pnpm dev
