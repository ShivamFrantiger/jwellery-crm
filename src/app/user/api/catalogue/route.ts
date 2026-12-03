import { NextResponse, connection } from 'next/server';
import { AppError, handleApiError } from '@/lib/api-response';
import { getActiveConstants, listCatalogItems } from '@/lib/queries';
import { getCustomerSession } from '@/lib/session';

export async function GET(request: Request) {
  await connection();
  try {
    const session = await getCustomerSession();
    if (!session) {
      throw new AppError('Not authenticated', 401, 'UNAUTHENTICATED');
    }
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') ?? undefined;
    const search = searchParams.get('search') ?? undefined;

    const [items, activeConstant] = await Promise.all([
      listCatalogItems({ type, search }),
      getActiveConstants(),
    ]);

    return NextResponse.json({
      items,
      gold_rate_per_tola: activeConstant?.gold_rate_per_tola ?? 0,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
