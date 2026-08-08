import { POST as generateHandler } from '../generate/route';

export async function POST(request: Request) {
  return generateHandler(request);
}
