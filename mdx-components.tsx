import type { MDXComponents } from "mdx/types";

const components: MDXComponents = {
  a: ({ href = "", children, ...props }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  h2: ({ children, ...props }) => <h2 {...props}>{children}</h2>,
  h3: ({ children, ...props }) => <h3 {...props}>{children}</h3>,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
