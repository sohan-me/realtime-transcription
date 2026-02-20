from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime


class TranscriptionSessionResponse(BaseModel):
	transcript: Optional[str] = None
	duration_seconds: Optional[float] = None
	word_count: Optional[int] = None
	started_at: datetime
	ended_at: Optional[datetime] = None
	status: Optional[str] = None

	model_config = ConfigDict(from_attribute=True)