/**
 * SSRF (Server-Side Request Forgery) protection utilities.
 * SSRF（服务器端请求伪造）保护工具。
 *
 * Validates URLs to prevent requests to internal/private network addresses.
 * 验证URL以防止请求内部/私有网络地址。
 * Used by any API route that fetches a user-supplied URL server-side.
 * 用于任何在服务器端获取用户提供的URL的API路由。
 */

/** Check if hostname is in the 172.16.0.0 - 172.31.255.255 private range */ // 检查主机名是否在172.16.0.0 - 172.31.255.255私有范围内
function isPrivate172(hostname: string): boolean {
  if (!hostname.startsWith('172.')) return false;
  const second = parseInt(hostname.split('.')[1], 10);
  return second >= 16 && second <= 31;
}

/**
 * Validate a URL against SSRF attacks.
 * 验证URL以防止SSRF攻击。
 * Returns null if the URL is safe, or an error message string if blocked.
 * 如果URL安全返回null，如果被阻止则返回错误消息字符串。
 */
export function validateUrlForSSRF(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'Invalid URL';
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return 'Only HTTP(S) URLs are allowed';
  }

  // Self-hosted deployments can set ALLOW_LOCAL_NETWORKS=true to skip private-IP checks // 自托管部署可以设置ALLOW_LOCAL_NETWORKS=true跳过私有IP检查
  const allowLocal = process.env.ALLOW_LOCAL_NETWORKS;
  if (allowLocal === 'true' || allowLocal === '1') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '0.0.0.0' ||
    hostname.startsWith('10.') ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('169.254.') ||
    isPrivate172(hostname) ||
    hostname.endsWith('.local') ||
    hostname.startsWith('fd') ||
    hostname.startsWith('fe80')
  ) {
    return 'Local/private network URLs are not allowed';
  }

  return null;
}
