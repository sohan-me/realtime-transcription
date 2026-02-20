from tortoise import models, fields
from uuid import uuid4
from enum import Enum


class STATUS(str, Enum):
	ACTIVE = 'active'
	COMPLETED = 'completed'
	FAILED = 'failed'


class TranscriptionSession(models.Model):
	id = fields.UUIDField(pk=True, default=uuid4)

	transcript = fields.TextField(null=True, blank=True)
	duration_seconds = fields.FloatField(null=True, blank=True)
	word_count = fields.IntField(null=True, blank=True)
	status = fields.CharEnumField(STATUS, default=STATUS.ACTIVE)

	started_at = fields.DatetimeField(auto_now_add=True)
	ended_at = fields.DatetimeField(null=True, blank=True)

	def __str__(self) -> str:
		return self.transcript[:10] if self.transcript else 'N/A' 