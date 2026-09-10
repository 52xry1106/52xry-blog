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
  subtitle: "记录生活琐细、所见所感与漫漫岁月",
  description: "一个专注于日常记录、随笔思考与摄影分享的个人独立博客空间。",
  author: "52xry",
  avatar: "/images/avatar.svg",
  bio: "记录柴米油盐与天地山川。保持真诚，记录生活，热爱漫漫旅程。",
  siteUrl: "https://52xry.com",
  socials: {
    github: "https://github.com",
    email: "mailto:contact@52xry.com",
    rss: true,
  },
  nav: [
    { name: "首页", href: "/" },
    { name: "全部文章", href: "/posts" },
    { name: "日常随记", href: "/tags/%E6%97%A5%E5%B8%B8%E9%9A%8F%E8%AE%B0" },
    { name: "生活摄影", href: "/gallery" },
    { name: "标签分类", href: "/tags" },
    { name: "关于", href: "/about" },
  ],
};
