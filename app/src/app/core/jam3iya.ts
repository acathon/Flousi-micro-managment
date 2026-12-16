/**
 * Jam3iya (جمعية): a rotating savings group. Each month every member pays the same amount and one
 * member takes the whole pot, in an agreed order. No interest, no bank. Pure functions.
 */

import { addMonths } from './dates';
import { monthlyPayment } from './car';
import { round3 } from './money';

export interface Jam3iyaInput {
  /** what each member pays per month, DT */
  perMonth: number;
  members: number;
  /** your turn to take the pot, 1 = first */
  turn: number;
  /** first payment, YYYY-MM-DD */
  start: string;
  /** for comparison: the average consumer loan rate, % a year */
  loanRatePct: number;
}

export interface Jam3iyaResult {
  pot: number;
  /** the day you take the pot */
  payoutDay: string;
  /** what you have paid in when you take it (your turn's payment included) */
  paidBefore: number;
  /** what you still pay after taking it */
  paidAfter: number;
  /** months earlier than saving the same amount alone */
  monthsEarlier: number;
  /** taking the pot early is like an interest-free loan of this much */
  advance: number;
  /** what a bank loan of `advance` over the remaining months would cost in interest */
  interestAvoided: number;
  lastDay: string;
}

export function jam3iya(x: Jam3iyaInput): Jam3iyaResult {
  const members = Math.max(2, Math.round(x.members));
  const turn = Math.min(members, Math.max(1, Math.round(x.turn)));
  const pot = round3(x.perMonth * members);
  const paidBefore = round3(x.perMonth * turn);
  const paidAfter = round3(x.perMonth * (members - turn));
  const advance = paidAfter;
  const remaining = members - turn;
  const interestAvoided = remaining > 0 ? Math.max(0, round3(monthlyPayment(advance, x.loanRatePct, remaining) * remaining - advance)) : 0;
  return {
    pot,
    payoutDay: addMonths(x.start, turn - 1),
    paidBefore,
    paidAfter,
    monthsEarlier: members - turn,
    advance,
    interestAvoided,
    lastDay: addMonths(x.start, members - 1),
  };
}
