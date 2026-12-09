from datetime import date, datetime
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

Required = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
ContactStatus = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


class _Optionals(BaseModel):
    """Turns blank optional text into null."""

    @field_validator("*", mode="before")
    @classmethod
    def _blank_to_none(cls, v):
        if isinstance(v, str) and not v.strip():
            return None
        return v.strip() if isinstance(v, str) else v


class OrganizationIn(_Optionals):
    name: Required
    website: Optional[str] = None
    industry: Optional[str] = None
    notes: Optional[str] = None


class OrganizationOut(BaseModel):
    id: int
    name: str
    website: Optional[str]
    industry: Optional[str]
    notes: Optional[str]
    created_at: datetime
    contact_count: int = 0
    deal_count: int = 0


class ContactIn(_Optionals):
    first_name: Required
    last_name: Required
    email: Optional[str] = None
    phone: Optional[str] = None
    job_title: Optional[str] = None
    organization_id: int
    status: ContactStatus = "lead"


class ContactOut(BaseModel):
    id: int
    first_name: str
    last_name: str
    name: str
    email: Optional[str]
    phone: Optional[str]
    job_title: Optional[str]
    organization_id: Optional[int]
    organization_name: Optional[str]
    status: str
    created_at: datetime


class DealIn(_Optionals):
    name: Required
    organization_id: int
    contact_id: Optional[int] = None
    stage: Stage = "new"
    value: int = Field(ge=0, description="US cents")
    probability: Optional[int] = Field(default=None, ge=0, le=100)
    close_date: Optional[date] = None


class DealOut(BaseModel):
    id: int
    name: str
    organization_id: Optional[int]
    organization_name: Optional[str]
    contact_id: Optional[int]
    contact_name: Optional[str]
    stage: str
    value: int
    probability: int
    close_date: Optional[date]
    position: int
    created_at: datetime


class MoveIn(BaseModel):
    stage: Stage
    position: int = Field(ge=0)


class ActivityIn(_Optionals):
    type: ActivityType
    contact_id: Optional[int] = None
    deal_id: Optional[int] = None
    description: Required
    occurred_at: date
    follow_up_date: Optional[date] = None
    done: bool = False

    @model_validator(mode="after")
    def _one_subject(self):
        if (self.contact_id is None) == (self.deal_id is None):
            raise ValueError("Choose either a contact or a deal")
        return self


class ActivityUpdate(_Optionals):
    type: ActivityType
    description: Required
    occurred_at: date
    follow_up_date: Optional[date] = None
    done: bool = False


class DoneIn(BaseModel):
    done: bool


class ActivityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    type: str
    contact_id: Optional[int]
    deal_id: Optional[int]
    description: str
    occurred_at: date
    follow_up_date: Optional[date]
    done: bool
    created_at: datetime
    subject_kind: str
    subject_id: int
    subject_name: Optional[str]
    organization_id: Optional[int]
    organization_name: Optional[str]


class DeleteImpact(BaseModel):
    kind: str
    name: str
    contacts: int = 0
    deals: int = 0
    activities: int = 0
