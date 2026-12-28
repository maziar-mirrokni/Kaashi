// Error responses as RFC 9457 problem details (application/problem+json).
// See docs/api.md for the problem types.

import { STATUS_CODES } from 'node:http';
import type { SchemaIssue } from '@kaashi/shared';
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

/** Base of Kaashi's problem type URIs. They identify problems and need not resolve. */
const PROBLEM_BASE = 'https://kaashi.dev/problems/';

export const PROBLEM_TYPES = {
  validationFailed: `${PROBLEM_BASE}validation-failed`,
  unknownObject: `${PROBLEM_BASE}unknown-object`,
  recordNotFound: `${PROBLEM_BASE}record-not-found`,
  unknownField: `${PROBLEM_BASE}unknown-field`,
  objectExists: `${PROBLEM_BASE}object-exists`,
  tableExists: `${PROBLEM_BASE}table-exists`,
  fieldExists: `${PROBLEM_BASE}field-exists`,
  lastField: `${PROBLEM_BASE}last-field`,
} as const;

export interface Problem {
  /** A URI identifying the kind of problem; `about:blank` for plain HTTP errors. */
  type: string;
  title: string;
  status: number;
  detail?: string;
  /** Validation problems, one per invalid value. */
  issues?: SchemaIssue[];
}

/** Thrown by route handlers; the error handler sends it as a problem response. */
export class ProblemError extends Error {
  constructor(readonly problem: Problem) {
    super(problem.detail ?? problem.title);
  }
}

export function sendProblem(reply: FastifyReply, problem: Problem): FastifyReply {
  return reply.code(problem.status).type('application/problem+json').send(problem);
}

/** A problem for a plain HTTP error, titled with the standard status text. */
function httpProblem(status: number, detail?: string): Problem {
  const problem: Problem = { type: 'about:blank', title: STATUS_CODES[status] ?? 'Error', status };
  if (detail !== undefined) problem.detail = detail;
  return problem;
}

/** Sends a 404 problem for a request that matches no route. */
export function sendRouteNotFound(request: FastifyRequest, reply: FastifyReply): FastifyReply {
  return sendProblem(reply, httpProblem(404, `No route for ${request.method} ${request.url}`));
}

/**
 * Sends every error, including Fastify's own (such as invalid JSON), as a
 * problem. Requests that match no route get a 404 problem, unless `notFound`
 * handles them (the web app serves its pages this way).
 */
export function registerProblemHandlers(
  app: FastifyInstance,
  notFound: (request: FastifyRequest, reply: FastifyReply) => FastifyReply = sendRouteNotFound,
): void {
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof ProblemError) {
      return sendProblem(reply, error.problem);
    }

    const status = error.statusCode ?? 500;
    if (status >= 400 && status < 500) {
      return sendProblem(reply, httpProblem(status, error.message));
    }

    // Server errors are logged in full but never expose their details.
    request.log.error(error);
    return sendProblem(reply, httpProblem(500));
  });

  app.setNotFoundHandler(notFound);
}
