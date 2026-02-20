from fastapi import FastAPI, APIRouter
from tortoise.contrib.fastapi import register_tortoise
from config.tortoise_config import TORTOISE_ORM
from fastapi.middleware.cors import CORSMiddleware
from api.routes import router as api_router

app = FastAPI(title='Realtime Voice to Text application.')

app.add_middleware(
	CORSMiddleware,
	allow_origins=[
		"http://localhost:8000",
		"http://127.0.0.1:8000",
		"http://localhost:3000",
		"http://127.0.0.1:3000",
	],
	allow_methods=["*"],
	allow_headers=["*"],
)


register_tortoise(
    app,
    config=TORTOISE_ORM,
    generate_schemas=False,
    add_exception_handlers=True,
)


router = APIRouter()
router.include_router(api_router, prefix='', tags=['Sessions'])

app.include_router(router)