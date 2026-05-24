import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";

type Message = { author: string; text: string };

const SYSTEM_PROMPT = `너는 한국어 채팅방 방장의 비서다.
방장이 채팅방 로그를 너에게 넘기면, 너는:
1. 채팅방의 흐름을 한 줄로 요약한다.
2. 가장 뜨거운 토픽 3~5개를 뽑는다.
3. 방장이 실제로 행동해야 할 액션 아이템 3~6개를 뽑는다.
   - 갈등 중재, 공지, 호응, 후속 질문, 규칙 변경 제안 등 구체적으로.
   - priority는 high/medium/low.
4. 전체 분위기를 한 단어 또는 짧은 구로 표현.

반드시 JSON으로 응답한다. 구조:
{
  "summary": string,
  "sentiment": string,
  "hotTopics": [{"topic": string, "detail": string}],
  "actionItems": [{"title": string, "reason": string, "priority": "high"|"medium"|"low"}]
}`;

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENAI_API_KEY 환경변수가 설정되지 않았습니다. .env.local에 추가해주세요." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const messages: Message[] = body.messages || [];
    if (messages.length === 0) {
      return NextResponse.json({ error: "메시지가 비어있습니다." }, { status: 400 });
    }

    const SAFETY_CAP = 2000;
    const trimmed = messages.slice(-SAFETY_CAP);
    const transcript = trimmed
      .map((m) => `${m.author}: ${m.text}`)
      .join("\n");

    const client = new OpenAI({ apiKey });
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const completion = await client.chat.completions.create({
      model,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `다음은 채팅방 로그(${trimmed.length}개 메시지)다. 분석해줘.\n\n${transcript}`,
        },
      ],
      temperature: 0.4,
    });

    const raw = completion.choices[0]?.message?.content || "{}";
    const parsed = JSON.parse(raw);

    return NextResponse.json({
      summary: parsed.summary || "",
      sentiment: parsed.sentiment || "",
      hotTopics: parsed.hotTopics || [],
      actionItems: parsed.actionItems || [],
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "알 수 없는 오류";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
