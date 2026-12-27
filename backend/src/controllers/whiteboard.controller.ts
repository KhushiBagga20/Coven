import type { Request, Response } from 'express'
import { z } from 'zod'

import { prisma } from '../models/prisma.js'
import { assertMembership } from '../services/room.service.js'
import * as whiteboards from '../services/whiteboard.service.js'
import { peopleOn } from '../sockets/whiteboard.gateway.js'
import { HttpError } from '../utils/HttpError.js'

/** The shelf of whiteboards, and their pictures. Everything drawn on one is in `whiteboard.gateway.ts`. */
async function gate(req: Request) {
  const roomId = req.params.id!
  await assertMembership(req.userId!, roomId)
  if (!(await whiteboards.ready())) throw HttpError.unavailable('This server hasn’t been updated for whiteboards yet.')
  return roomId
}

/** Being in a room says nothing about a subject or a board from some other one. */
async function subjectIn(roomId: string, subjectId: unknown) {
  if (typeof subjectId !== 'string' || !subjectId) throw HttpError.badRequest('Which subject?')
  const subject = await prisma.subject.findFirst({ where: { id: subjectId, roomId }, select: { id: true } })
  if (!subject) throw HttpError.notFound('That subject is not in this room.')
  return subject.id
}
async function boardIn(roomId: string, boardId: string) {
  const board = await prisma.whiteboard.findFirst({ where: { id: boardId, roomId }, select: { id: true } })
  if (!board) throw HttpError.notFound('That whiteboard is gone.')
  return board.id
}

export async function list(req: Request, res: Response) {
  const roomId = await gate(req)
  const boards = await whiteboards.list(await subjectIn(roomId, req.query.subjectId))
  res.json({ boards: boards.map((board) => ({ ...board, here: peopleOn(board.id) })) })
}

const input = z.object({ subjectId: z.string(), title: z.string().trim().min(1, 'Give the whiteboard a name').max(120) })

export async function create(req: Request, res: Response) {
  const roomId = await gate(req)
  const { subjectId, title } = input.parse(req.body)
  const board = await whiteboards.create({ roomId, subjectId: await subjectIn(roomId, subjectId), userId: req.userId!, title })
  res.status(201).json({ board })
}

export async function addPicture(req: Request, res: Response) {
  const boardId = await boardIn(await gate(req), req.params.boardId!)
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw HttpError.badRequest('There was no picture in that.')
  res.status(201).json({ file: await whiteboards.savePicture(boardId, req.body) })
}

export async function picture(req: Request, res: Response) {
  const boardId = await boardIn(await gate(req), req.params.boardId!)
  const file = req.params.file!
  if (!/^[\w-]{36}\.(webp|jpg|png)$/.test(file)) throw HttpError.notFound('That picture is gone.')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  /* Its name is made up once and never used again, so a copy is good forever. */
  res.sendFile(whiteboards.pictureFile(boardId, file), { maxAge: '365d', immutable: true, cacheControl: true }, (cause) => {
    if (cause && !res.headersSent) res.status(404).json({ error: 'That picture is gone.' })
  })
}
