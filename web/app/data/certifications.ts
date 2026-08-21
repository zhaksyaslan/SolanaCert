export type Certification = {
  slug: string;
  title: string;
  mark: string;
  issuer: string;
  available: boolean;
};

export const certifications: readonly Certification[] = [
  { slug: "golang", title: "Golang Developer", mark: "GO", issuer: "Superteam Demo", available: true },
  { slug: "php", title: "PHP Developer", mark: "PHP", issuer: "Superteam Demo", available: false },
  { slug: "zig", title: "Zig Developer", mark: "ZIG", issuer: "Superteam Demo", available: false },
  { slug: "csharp", title: "C# Developer", mark: "C#", issuer: "Superteam Demo", available: false },
  { slug: "rust", title: "Rust Developer", mark: "RS", issuer: "Superteam Demo", available: false },
  { slug: "solana", title: "Solana Developer", mark: "SOL", issuer: "Superteam Demo", available: false },
];
