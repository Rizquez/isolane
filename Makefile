.PHONY: i run build preview lint format format-check tests

i:
	npm install

run:
	npm run dev

build:
	npm run build

preview:
	npm run preview

lint:
	npm run lint

format:
	npm run format

format-check:
	npm run format:check

tests:
	node --test tests/*.test.mjs