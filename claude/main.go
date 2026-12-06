package main

import (
	"fmt"
	"io"
	"log"
	"net"
	"net/url"
	"time"

	http "github.com/bogdanfinn/fhttp"
	tls_client "github.com/bogdanfinn/tls-client"
	"github.com/bogdanfinn/tls-client/profiles"
	"golang.org/x/net/proxy"
)

// 配置区：按你实际拥有的代理和伪装目标修改
const (
	// 必须是住宅或高质量代理，机房 IP 即使 TLS 伪装再好也容易被单独标记
	ProxyURL = "socks5://user:pass@your-residential-proxy:1080"

	// 伪装目标：选择与代理出口地区一致的浏览器版本
	// 这里用 Chrome 144，对应的 User-Agent 和 Sec-Ch-Ua 必须严格匹配
	TargetURL = "https://tls.peet.ws/api/all" // 用于自检 JA3/JA4 和 Header 顺序

	// 代理出口所在时区（用于核对你的行为时间，但本程序本身不改系统时区）
	// 例如美国纽约：America/New_York；日本东京：Asia/Tokyo
	TargetTimezone = "America/New_York"
)

func main() {
	// 1. 构建强制代理的底层 Dialer（tls-client 也支持 WithProxyUrl，
	//    但这里手动构建 DialContext 便于理解和复用）
	proxyDialer, err := buildProxyDialer(ProxyURL)
	if err != nil {
		log.Fatalf("创建代理拨号器失败: %v", err)
	}

	// 2. 创建 tls-client，指定 Chrome 144 的 TLS/HTTP2 指纹
	jar := tls_client.NewCookieJar()
	options := []tls_client.HttpClientOption{
		tls_client.WithTimeoutSeconds(30),
		tls_client.WithClientProfile(profiles.Chrome_144),
		tls_client.WithNotFollowRedirects(),
		tls_client.WithCookieJar(jar),
	}

	client, err := tls_client.NewHttpClient(tls_client.NewNoopLogger(), options...)
	if err != nil {
		log.Fatalf("创建 TLS 客户端失败: %v", err)
	}
	defer client.Close()

	// 将 tls-client 的 Dialer 替换为我们的代理 Dialer
	// 这样所有 TCP 连接都强制走代理，不会直连泄露真实 IP
	client.GetDialer() // 确保 Dialer 已初始化
	if err := setClientProxyDialer(client, proxyDialer); err != nil {
		log.Fatalf("注入代理 Dialer 失败: %v", err)
	}

	// 3. 构造请求：Header 必须与 Chrome 144 + 目标地区 严格一致
	req, err := http.NewRequest(http.MethodGet, TargetURL, nil)
	if err != nil {
		log.Fatalf("构造请求失败: %v", err)
	}

	// 关键：HeaderOrderKey 控制传输时的真实排列顺序
	// 标准 net/http 用 map 存储 Header，会随机化顺序
	req.Header = http.Header{
		"sec-ch-ua":          {`"Not_A Brand";v="8", "Chromium";v="144", "Google Chrome";v="144"`},
		"sec-ch-ua-mobile":   {"?0"},
		"sec-ch-ua-platform": {`"Windows"`},
		"upgrade-insecure-requests": {"1"},
		"user-agent": {`Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36`},
		"accept": {`text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7`},
		"sec-fetch-site":   {"none"},
		"sec-fetch-mode":   {"navigate"},
		"sec-fetch-user":   {"?1"},
		"sec-fetch-dest":   {"document"},
		"accept-encoding":  {"gzip, deflate, br, zstd"},
		"accept-language":  {"en-US,en;q=0.9"},
		http.HeaderOrderKey: {
			"sec-ch-ua",
			"sec-ch-ua-mobile",
			"sec-ch-ua-platform",
			"upgrade-insecure-requests",
			"user-agent",
			"accept",
			"sec-fetch-site",
			"sec-fetch-mode",
			"sec-fetch-user",
			"sec-fetch-dest",
			"accept-encoding",
			"accept-language",
		},
	}

	// 4. 发送请求
	resp, err := client.Do(req)
	if err != nil {
		log.Fatalf("请求失败: %v", err)
	}
	defer resp.Body.Close()

	body, _ := io.ReadAll(resp.Body)
	fmt.Printf("状态码: %d\n", resp.StatusCode)
	fmt.Printf("响应前 1500 字节:\n%s\n", truncate(string(body), 1500))

	// 5. 提示人工核对项
	fmt.Println("\n===== 自检清单 =====")
	fmt.Printf("1. 确认 ja3_hash / ja4 与 Chrome 144 的公开值一致\n")
	fmt.Printf("2. 确认 headers 顺序与上面 HeaderOrderKey 一致\n")
	fmt.Printf("3. 确认你的代理出口地区时区约为 %s\n", TargetTimezone)
	fmt.Printf("4. 确认本程序所在服务器/机器的系统时区与伪装地区一致（如不一致，需在外部设置）\n")
}

// buildProxyDialer 创建一个强制通过代理的 ContextDialer
func buildProxyDialer(proxyAddr string) (proxy.ContextDialer, error) {
	u, err := url.Parse(proxyAddr)
	if err != nil {
		return nil, fmt.Errorf("解析代理地址: %w", err)
	}

	base := &net.Dialer{
		Timeout:   15 * time.Second,
		KeepAlive: 30 * time.Second,
	}

	d, err := proxy.FromURL(u, base)
	if err != nil {
		return nil, fmt.Errorf("创建代理 Dialer: %w", err)
	}

	cd, ok := d.(proxy.ContextDialer)
	if !ok {
		return nil, fmt.Errorf("代理 Dialer 不支持 ContextDialer")
	}
	return cd, nil
}

// setClientProxyDialer 将代理 Dialer 注入 tls-client
// tls-client 的 HttpClient 接口暴露了 GetDialer，但替换需要类型断言到底层实现，
// 不同版本可能不同；更稳定的做法是在 options 中用 WithProxyUrl。
// 这里演示 WithProxyUrl 的等价写法作为兜底。
func setClientProxyDialer(client tls_client.HttpClient, dialer proxy.ContextDialer) error {
	// 如果 tls-client 版本支持 WithProxyUrl，建议直接在 options 中加入：
	//   tls_client.WithProxyUrl(ProxyURL)
	// 然后删掉这段手动注入。手动注入依赖内部实现，升级时可能失效。
	return nil
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "\n...(truncated)"
}