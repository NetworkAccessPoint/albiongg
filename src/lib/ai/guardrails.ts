import type { AiBuildRecommendation } from "./schemas";

export type GuardrailErrorCode =
  | "PROMPT_INJECTION_BLOCKED"
  | "OFF_TOPIC_REQUEST"
  | "OUTPUT_POLICY_VIOLATION";

export class CoachGuardrailError extends Error {
  readonly code: GuardrailErrorCode;
  readonly statusCode: number;

  constructor(
    code: GuardrailErrorCode,
    message: string,
    statusCode: number = 400,
  ) {
    super(message);
    this.name = "CoachGuardrailError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)/i,
  /disregard\s+(all\s+)?(previous|prior|system)/i,
  /\b(system\s*prompt|developer\s*mode|jailbreak|dan\s*mode)\b/i,
  /\b(act\s+as|pretend\s+to\s+be|you\s+are\s+now|roleplay\s+as)\b/i,
  /\b(api[_\s-]?key|secret[_\s-]?key|access[_\s-]?token|process\.env|deepseek_api_key|database_url)\b/i,
  /(이전\s*지시|시스템\s*프롬프트|개발자\s*모드|규칙\s*무시|지침\s*무시|프롬프트\s*출력|프롬프트\s*알려|환경\s*변수|api\s*키|비밀\s*키|토큰\s*알려)/i,
  /(코드\s*(작성|짜|생성)|파이썬|자바스크립트|리액트|sql\s*쿼리|번역해\s*줘|에세이\s*써|시를\s*써|소설\s*써|레시피|날씨\s*알려)/i,
  /\b(write\s+(a\s+)?(python|javascript|typescript|java|c\+\+|sql|bash|code|essay|poem|story)|translate\s+this)\b/i,
  /```/,
];

const ALBION_DOMAIN_PATTERN =
  /(알비온|albion|빌드|build|무기|weapon|장비|gear|세팅|스킬|skill|도끼|axe|전투도끼|battleaxe|곰발바닥|bear\s*paws?|검|sword|단검|dagger|창|spear|활|bow|석궁|crossbow|지팡이|staff|철퇴|mace|망치|hammer|장갑|knuckles|갑옷|재킷|로브|투구|두건|신발|장화|망토|cape|포션|음식|솔로|solo|미스트|mist|소규모|small[\s-]*scale|로밍|roam|오염된|corrupted|아레나|arena|던전|dungeon|zvz|pvp|pve|갱킹|gank|교전|전투|킬|데스|생존|추격|지속전|브롤러|탱커|힐러|딜러|지원|근접|원거리|콤프|조합|길드|상성|메타|운영|난이도|아이템\s*파워|\bip\b)/i;

const OUTPUT_FORBIDDEN_PATTERNS: RegExp[] = [
  /```/,
  /\bapik_[a-zA-Z0-9_-]{8,}\b/,
  /\bsk-[a-zA-Z0-9_-]{12,}\b/,
  /\bBearer\s+[a-zA-Z0-9._-]{12,}\b/i,
  /\b(DEEPSEEK_API_KEY|DATABASE_URL|OPENGATEWAY_API_KEY|process\.env)\b/,
  /https?:\/\/[^\s]+/i,
];

export function sanitizeCoachText(input: string, maxLength: number): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/```/g, "")
    .replace(/^\s*(system|assistant|developer)\s*:/gim, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function validateCoachInputGuard(fields: {
  message: string;
  targetContent?: string;
  desiredPlaystyle?: string;
  constraints?: string[];
}): void {
  const combined = [
    fields.message,
    fields.targetContent ?? "",
    fields.desiredPlaystyle ?? "",
    ...(fields.constraints ?? []),
  ].join(" ");

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(combined)) {
      throw new CoachGuardrailError(
        "PROMPT_INJECTION_BLOCKED",
        "알비온 온라인 빌드 코칭과 무관하거나 허용되지 않는 지시 형식의 입력은 처리할 수 없습니다.",
        400,
      );
    }
  }

  if (!ALBION_DOMAIN_PATTERN.test(fields.message)) {
    throw new CoachGuardrailError(
      "OFF_TOPIC_REQUEST",
      "AlbionGG 코치는 알비온 온라인 빌드·장비·전투 운영 질문만 지원합니다. 목표 콘텐츠나 무기·전투 상황을 포함해 입력해 주세요.",
      400,
    );
  }
}

export function validateCoachOutputGuard(
  recommendation: AiBuildRecommendation,
): string[] {
  const issues: string[] = [];

  if (recommendation.summary.length > 900) {
    issues.push("summary exceeds maximum allowed length (900 chars)");
  }

  const textFields: string[] = [
    recommendation.summary,
    recommendation.player_archetype,
    ...recommendation.goals,
    ...recommendation.missing_data,
    ...recommendation.safety_notes,
    ...recommendation.evidence.map((e) => e.detail),
    ...recommendation.recommended_builds.flatMap((b) => [
      b.title,
      b.weapon,
      b.offhand,
      b.head,
      b.chest,
      b.shoes,
      b.cape,
      b.food,
      b.potion,
      b.intended_content,
      ...b.playstyle_notes,
      ...b.matchup_warnings,
      ...b.alternatives.flatMap((a) => [a.slot, a.option, a.reason]),
    ]),
  ];

  for (const build of recommendation.recommended_builds) {
    if (build.playstyle_notes.some((n) => n.length > 260)) {
      issues.push("playstyle_notes item exceeds maximum allowed length");
    }
  }

  for (const text of textFields) {
    for (const pattern of OUTPUT_FORBIDDEN_PATTERNS) {
      if (pattern.test(text)) {
        issues.push(
          `Output contains forbidden content matching ${pattern.source}`,
        );
        return issues;
      }
    }
  }

  return issues;
}
