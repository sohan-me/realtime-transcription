#!/bin/sh

echo "Running migrations..."

aerich init -t config.tortoise_config.TORTOISE_ORM
aerich init-db
aerich migrate
aerich upgrade

echo "Starting app..."
exec uvicorn main:app --host 0.0.0.0 --port 8000
