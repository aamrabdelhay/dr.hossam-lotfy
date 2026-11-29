export async function readApiResponse(response: Response): Promise<any> {
  const body = await response.text();
  if (!body.trim()) {
    return { error: `الخادم لم يُرجع استجابة (HTTP ${response.status}). حدّث الصفحة وحاول مرة أخرى.` };
  }
  try {
    return JSON.parse(body);
  } catch {
    return { error: `الخادم أرسل استجابة غير صالحة (HTTP ${response.status}). حاول مرة أخرى.` };
  }
}
