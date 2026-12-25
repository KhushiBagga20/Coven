import { randomUUID } from 'node:crypto'

import { Prisma } from '@prisma/client'
import bcrypt from 'bcrypt'

import * as userModel from '../models/user.model.js'
import { HttpError } from '../utils/HttpError.js'

/* The native library, which works on its own threads. In JavaScript, a few
   friends signing in together froze every call, game and film for a second. */
const BCRYPT_ROUNDS = 12

export function hashPassword(plain: string) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS)
}

export function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash)
}

export async function register(input: { email: string; name: string; password: string }) {
  const taken = () => HttpError.conflict('That email is already registered')
  if (await userModel.findByEmail(input.email)) throw taken()

  try {
    const user = await userModel.createUser({
      email: input.email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
    })
    return userModel.toPublicUser(user)
  } catch (cause) {
    /* Pressed twice: both got past the check above while the password was
       being hashed, and the database let only one of them in. */
    if (cause instanceof Prisma.PrismaClientKnownRequestError && cause.code === 'P2002') throw taken()
    throw cause
  }
}

/** Compared against when there is no such account, so that takes as long as when there is. */
const nobody = hashPassword(randomUUID())

export async function login(input: { email: string; password: string }) {
  const user = await userModel.findByEmail(input.email)

  /*
   * Identical response whether the email exists or the password is wrong, so
   * this endpoint can't be used to work out which accounts are registered.
   * That goes for how long it takes, too.
   */
  const ok = await verifyPassword(input.password, user?.passwordHash ?? (await nobody))
  if (!user || !ok) throw HttpError.unauthorized('Email or password is incorrect')

  return userModel.toPublicUser(user)
}

export async function getUser(userId: string) {
  const user = await userModel.findById(userId)
  if (!user) throw HttpError.unauthorized()
  return userModel.toPublicUser(user)
}

/** Save the character somebody dresses as, so it follows them between devices. */
export async function setAvatar(userId: string, avatar: string) {
  return userModel.toPublicUser(await userModel.setAvatar(userId, avatar))
}
