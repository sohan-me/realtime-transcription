import os

TORTOISE_ORM = {
    "connections": {
        "default": os.getenv("DATABASE_URL")
    },
    "apps": {
        "models": {
            "models": [
                "api.models",
                "aerich.models"
            ],
            "default_connection": "default",
        },
    },
}