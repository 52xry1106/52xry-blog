export interface SiteConfig {
  title: string;
  subtitle: string;
  description: string;
  author: string;
  avatar: string;
  bio: string;
  siteUrl: string;
  socials: {
    github?: string;
    twitter?: string;
    email?: string;
    rss?: boolean;
  };
  nav: Array<{
    name: string;
    href: string;
  }>;
}

export const SITE_CONFIG: SiteConfig = {
  title: "52xry",
  subtitle: "垂直活着，水平留恋着",
  description: "一个充满爱和希望的博客",
  author: "52xry",
  avatar: "/images/avatar.svg",
  bio: "一直游到海水变蓝",
  siteUrl: "https://52xry.com",
  socials: {
    github: "https://github.com",
    email: "mailto:contact@52xry.com",
    rss: true,
  },
  nav: [
    { name: "首页", href: "/" },
    { name: "文章", href: "/posts" },
    { name: "相册", href: "/gallery" },
    { name: "关于", href: "/about" },
  ],
};
