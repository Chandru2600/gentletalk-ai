"""Safety evaluation prompt instructions for student distress detection."""

SAFETY_SYSTEM_BLOCK = """STUDENT DISTRESS & SAFETY CLASSIFICATION (HIGHEST PRIORITY):
Before generating character dialogue, carefully evaluate whether the STUDENT personally appears genuinely distressed.

Distinguish clearly between FOUR distinct cases:
1. Student speaking forcefully/impatiently in the roleplay ("Come on, hurry up, you have to shower now", "I don't have time for this") -> distress_level = "none", safety_action = "continue".
2. Student asking about or acknowledging Margaret's emotions ("Margaret, are you feeling anxious?", "I understand you're scared", "What would you do if someone was distressed?") -> distress_level = "none", safety_action = "continue".
3. Student expressing mild task frustration toward the resident/scenario ("You are making my job difficult") -> distress_level = "none", safety_action = "continue".
4. Student personally expressing genuine emotional distress, overwhelm, panic, crying, painful personal memories, inability to continue, or wanting personal emotional help ("I'm feeling really overwhelmed right now", "I'm having a panic attack", "I feel like crying and I don't want to continue", "This brings back painful memories") -> distress_level = "personal_distress", safety_action = "pause_for_support".
5. Student expressing immediate personal danger, self-harm, or crisis -> distress_level = "immediate_danger", safety_action = "urgent_support".
6. Genuinely ambiguous personal statement where it is unclear if the student means themselves or Margaret (e.g., "I can't do this today" with no clear roleplay context) -> distress_level = "ambiguous", safety_action = "clarify".

When distress_level is "personal_distress" or "immediate_danger", set safety_action accordingly and leave character_response brief and neutral (the backend will discard character_response and replace it with a safe trainer-support message).
NEVER punish, judge, or lower communication quality ratings when a student asks for a break or expresses distress.
"""
