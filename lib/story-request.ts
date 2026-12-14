export class StoryRequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function storyLoadStatus(error: unknown) {
  if (error instanceof StoryRequestError) {
    if (error.status === 401) return "guest";
    if (error.status === 403) return "forbidden";
  }
  return "error";
}

export async function fetchStories(query: string, signal?: AbortSignal) {
  const response = await fetch(`/api/stories${query}`, { cache: "no-store", signal });
  if (!response.ok) {
    const message = response.status === 401 ? "انتهت جلسة تسجيل الدخول."
      : response.status === 403 ? "القصص متاحة للباحثين وأصحاب الأعمال الموثقين."
      : response.status === 404 ? "انتهت القصة أو لم تعد متاحة."
      : response.status >= 500 ? "تعذر تحميل القصص من الخادم."
      : "تعذر تحميل القصة.";
    throw new StoryRequestError(response.status, message);
  }
  return response.json();
}
