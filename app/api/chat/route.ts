import { NextRequest, NextResponse } from "next/server"
import { groqChat } from "../../../lib/providers/groq"
import { getModel } from "@/lib/models/models"
import { ChatRequest } from "@/lib/types/types"

export async function POST(req: NextRequest) {
  try {
    const body: ChatRequest = await req.json()

    if (!body.prompt || !body.modelId) {
      return NextResponse.json(
        { error: "prompt e modelId são obrigatórios" },
        { status: 400 }
      )
    }

    const model = getModel(body.modelId)

    if (!model) {
      return NextResponse.json(
        { error: `Modelo ${body.modelId} não encontrado` },
        { status: 404 }
      )
    }

    const response = await groqChat(body)

    return NextResponse.json(response)

  } catch (error) {
    console.error("Erro na API:", error)
    const message = error instanceof Error ? error.message : "Erro interno do servidor"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}