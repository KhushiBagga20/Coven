import type { RoomType, RoomVisibility } from '../config/env.js'
import * as roomModel from '../models/room.model.js'
import type { RoomWithMembers } from '../models/room.model.js'
import { HttpError } from '../utils/HttpError.js'
import { slugify } from '../utils/slug.js'
import { presenceFor } from './presence.service.js'

/** Database row → the shape the client consumes, with live presence folded in. */
export function serialiseRoom(room: RoomWithMembers) {
  return {
    id: room.id,
    slug: room.slug,
    name: room.name,
    type: room.type,
    visibility: room.visibility,
    closed: room.closed,
    seats: room.seats,
    createdAt: room.createdAt,
    ownerId: room.ownerId,
    members: room.members.map((member) => ({
      id: member.user.id,
      name: member.user.name,
      avatar: member.user.avatar,
      role: member.role,
      joinedAt: member.joinedAt,
      lastSeen: member.lastSeen,
    })),
    /** Ids of members with a socket open, from the presence map not the DB. */
    online: presenceFor(room.id).map((present) => present.userId),
  }
}

export async function listRooms(userId: string) {
  const rooms = await roomModel.findRoomsForUser(userId)
  return rooms.map(serialiseRoom)
}

/**
 * Rooms anyone signed in can walk into.
 *
 * Deliberately does not leak the member list — only counts. Knowing a room
 * exists and how busy it is, is all the directory needs; who is inside is for
 * people who have actually joined.
 */
export async function discoverRooms(userId: string) {
  const rooms = await roomModel.findDiscoverableRooms(userId)

  return rooms.filter((room) => room.members.length > 0 || room.seats === null || room._count.members < room.seats).map((room) => ({
    id: room.id,
    slug: room.slug,
    name: room.name,
    type: room.type,
    visibility: room.visibility,
    createdAt: room.createdAt,
    memberCount: room._count.members,
    onlineCount: presenceFor(room.id).length,
    joined: room.members.length > 0,
  }))
}

export async function createRoom(
  userId: string,
  input: { name: string; type: RoomType; visibility: RoomVisibility },
) {
  const room = await roomModel.createRoom({
    name: input.name,
    type: input.type,
    visibility: input.visibility,
    slug: slugify(input.name),
    ownerId: userId,
  })
  lastTouched.delete(userId)
  return serialiseRoom(room)
}

export async function getRoom(userId: string, roomId: string) {
  const room = await roomModel.findRoomById(roomId)
  if (!room) throw HttpError.notFound('Room not found')

  // Membership is the read permission — don't leak who else is in a room.
  const isMember = room.members.some((member) => member.user.id === userId)
  if (!isMember) throw HttpError.forbidden('You are not in this room')

  return serialiseRoom(room)
}

/**
 * Whether there is a place for somebody new.
 *
 * Asked however they got here, so a link sent out last week cannot get past an
 * owner who has since closed the room. Never asked of a member: closing a room
 * is about who comes next, not about who is already in it.
 */
function assertPlace(room: RoomWithMembers) {
  if (room.closed) throw HttpError.forbidden('This space isn’t taking anyone new right now')
  if (room.seats !== null && room.members.length >= room.seats) throw HttpError.forbidden('Every seat in this space is taken')
}

/**
 * Walk into a room found on Discover.
 *
 * Gated on the room being open, which it previously was not: any signed-in
 * person holding an id could join anything, and ids are handed out by the
 * discover listing itself. A private room is reachable only through its code,
 * where holding the code is the permission.
 *
 * Reported as "not found" rather than "forbidden" on purpose — the id of a
 * private room should not be confirmable by probing this route.
 */
export async function joinRoom(userId: string, roomId: string) {
  const room = await roomModel.findRoomById(roomId)
  if (!room) throw HttpError.notFound('Room not found')

  const isMember = room.members.some((member) => member.user.id === userId)
  if (room.visibility !== 'open' && !isMember) throw HttpError.notFound('Room not found')
  if (!isMember) assertPlace(room)

  await roomModel.joinRoom(userId, roomId)
  lastTouched.delete(userId)

  const updated = await roomModel.findRoomById(roomId)
  return serialiseRoom(updated!)
}

/**
 * Join by the code people actually pass around — the slug, not the internal id.
 *
 * Deliberately not membership-gated: this *is* how you become a member. Holding
 * the code is the permission, which is the same model as an invite link.
 */
export async function joinRoomByCode(userId: string, code: string) {
  const slug = code.trim().toLowerCase()
  const room = await roomModel.findRoomBySlug(slug)
  if (!room) throw HttpError.notFound('No room with that code')
  if (!room.members.some((member) => member.user.id === userId)) assertPlace(room)

  await roomModel.joinRoom(userId, room.id)
  lastTouched.delete(userId)

  const updated = await roomModel.findRoomById(room.id)
  return serialiseRoom(updated!)
}

/** The room each person was last seen in, and when that was written down. */
const lastTouched = new Map<string, { roomId: string; at: number }>()
const TOUCH_EVERY_MS = 60_000

/**
 * Note that somebody was here, which is what orders their list of rooms.
 *
 * Every request in a room passes through here, and saving the time on each one
 * made every read wait for a write to reach the disk. The order only changes
 * when they move to a different room, so that is saved at once, and staying
 * put is saved once a minute.
 */
async function noteSeen(userId: string, roomId: string, membershipId: string) {
  const last = lastTouched.get(userId)
  const now = Date.now()
  if (last?.roomId === roomId && now - last.at < TOUCH_EVERY_MS) return
  if (lastTouched.size > 5_000) lastTouched.clear()
  lastTouched.set(userId, { roomId, at: now })
  await roomModel.touchMembership(membershipId)
}

/** Used by the socket gateway to gate presence on membership. */
export async function assertMembership(userId: string, roomId: string) {
  const membership = await roomModel.findMembership(userId, roomId)
  if (!membership) throw HttpError.forbidden('You are not in this room')
  await noteSeen(userId, roomId, membership.id)
  return membership
}

/**
 * Which of these rooms somebody belongs to, asked in one go.
 *
 * Only a question: having a room in your list is not being in it, so unlike
 * `assertMembership` this leaves "last seen" alone.
 */
export function roomsBelongedTo(userId: string, roomIds: string[]) {
  return roomModel.findMemberRoomIds(userId, roomIds)
}

/**
 * Change a room's settings. Only its owner may: a room's name and who can get
 * in are decisions about everybody in it, and the person who made it is the
 * one who answers for them.
 *
 * A new code replaces the old one outright, so every link already shared stops
 * working — the point of asking for one.
 */
export async function updateRoom(
  userId: string,
  roomId: string,
  changes: { name?: string; type?: RoomType; visibility?: RoomVisibility; closed?: boolean; seats?: number | null; newCode?: boolean },
) {
  const room = await roomModel.findRoomById(roomId)
  if (!room || !room.members.some((member) => member.user.id === userId)) throw HttpError.notFound('Room not found')
  if (room.ownerId !== userId) throw HttpError.forbidden('Only the person who made this room can change its settings')

  const name = changes.name ?? room.name
  const updated = await roomModel.updateRoom(roomId, {
    ...(changes.name !== undefined ? { name: changes.name } : {}),
    ...(changes.type !== undefined ? { type: changes.type } : {}),
    ...(changes.visibility !== undefined ? { visibility: changes.visibility } : {}),
    ...(changes.closed !== undefined ? { closed: changes.closed } : {}),
    ...(changes.seats !== undefined ? { seats: changes.seats } : {}),
    ...(changes.newCode ? { slug: slugify(name) } : {}),
  })
  return serialiseRoom(updated)
}
