"""
=========================================================
LYTHON INSTRUCTION
=========================================================

Re-exports Instruction from models.py to preserve the
recovered module boundary (`from instruction import Instruction`).
"""

from models import Instruction

__all__ = ["Instruction"]
