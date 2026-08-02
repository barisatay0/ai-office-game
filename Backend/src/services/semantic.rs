use serde::{Deserialize, Serialize};
use tree_sitter::{Parser, Language};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SymbolSignature {
    pub name: String,
    pub kind: String,
    pub line_start: usize,
    pub line_end: usize,
    pub signature_text: String,
}

pub struct SemanticCodeParser;

impl SemanticCodeParser {
    pub fn parse_file_symbols(file_path: &str, source_code: &str) -> Result<Vec<SymbolSignature>, String> {
        if let Some(language) = Self::get_language_for_file(file_path) {
            let mut parser = Parser::new();
            if parser.set_language(&language).is_ok() {
                if let Some(tree) = parser.parse(source_code, None) {
                    let root_node = tree.root_node();
                    let mut symbols = Vec::new();
                    let mut cursor = root_node.walk();

                    for child in root_node.children(&mut cursor) {
                        let kind = child.kind();
                        if kind.contains("function")
                            || kind.contains("struct")
                            || kind.contains("enum")
                            || kind.contains("class")
                            || kind.contains("impl")
                            || kind.contains("interface")
                            || kind.contains("type")
                            || kind.contains("method")
                            || kind.contains("declaration")
                        {
                            let start_byte = child.start_byte();
                            let end_byte = child.end_byte();
                            let snippet = &source_code[start_byte..end_byte];

                            let signature_line = snippet.lines().next().unwrap_or_default().trim().to_string();

                            let name = child
                                .child_by_field_name("name")
                                .map(|n| &source_code[n.start_byte()..n.end_byte()])
                                .unwrap_or("unknown")
                                .to_string();

                            symbols.push(SymbolSignature {
                                name,
                                kind: kind.to_string(),
                                line_start: child.start_position().row + 1,
                                line_end: child.end_position().row + 1,
                                signature_text: signature_line,
                            });
                        }
                    }
                    if !symbols.is_empty() {
                        return Ok(symbols);
                    }
                }
            }
        }

        // Line-based regex/heuristic fallback for unsupported languages or plain files
        Ok(Self::parse_heuristic_symbols(source_code))
    }

    fn get_language_for_file(file_path: &str) -> Option<Language> {
        if file_path.ends_with(".rs") {
            Some(tree_sitter_rust::LANGUAGE.into())
        } else if file_path.ends_with(".ts") || file_path.ends_with(".tsx") || file_path.ends_with(".js") {
            Some(tree_sitter_typescript::LANGUAGE_TYPESCRIPT.into())
        } else if file_path.ends_with(".py") {
            Some(tree_sitter_python::LANGUAGE.into())
        } else if file_path.ends_with(".go") {
            Some(tree_sitter_go::LANGUAGE.into())
        } else if file_path.ends_with(".cpp") || file_path.ends_with(".c") || file_path.ends_with(".h") || file_path.ends_with(".hpp") {
            Some(tree_sitter_cpp::LANGUAGE.into())
        } else if file_path.ends_with(".java") {
            Some(tree_sitter_java::LANGUAGE.into())
        } else if file_path.ends_with(".cs") {
            Some(tree_sitter_c_sharp::LANGUAGE.into())
        } else {
            None
        }
    }

    fn parse_heuristic_symbols(source_code: &str) -> Vec<SymbolSignature> {
        let mut symbols = Vec::new();
        for (idx, line) in source_code.lines().enumerate() {
            let trimmed = line.trim();
            if trimmed.starts_with("pub fn ")
                || trimmed.starts_with("fn ")
                || trimmed.starts_with("func ")
                || trimmed.starts_with("def ")
                || trimmed.starts_with("class ")
                || trimmed.starts_with("public ")
                || trimmed.starts_with("private ")
            {
                symbols.push(SymbolSignature {
                    name: trimmed.split_whitespace().nth(1).unwrap_or("unknown").to_string(),
                    kind: "declaration".into(),
                    line_start: idx + 1,
                    line_end: idx + 1,
                    signature_text: trimmed.to_string(),
                });
            }
        }
        symbols
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_go_ast_parsing() {
        let go_code = r#"package main
import "fmt"

func CalculateTotal(a int, b int) int {
    return a + b
}
"#;
        let symbols = SemanticCodeParser::parse_file_symbols("main.go", go_code).unwrap();
        assert!(!symbols.is_empty());
        assert!(symbols.iter().any(|s| s.signature_text.contains("CalculateTotal")));
    }

    #[test]
    fn test_cpp_ast_parsing() {
        let cpp_code = r#"
class Engine {
public:
    void StartEngine() {}
};
"#;
        let symbols = SemanticCodeParser::parse_file_symbols("engine.cpp", cpp_code).unwrap();
        assert!(!symbols.is_empty());
        assert!(symbols.iter().any(|s| s.signature_text.contains("Engine")));
    }

    #[test]
    fn test_java_ast_parsing() {
        let java_code = r#"
public class PaymentGateway {
    public void processPayment() {}
}
"#;
        let symbols = SemanticCodeParser::parse_file_symbols("PaymentGateway.java", java_code).unwrap();
        assert!(!symbols.is_empty());
        assert!(symbols.iter().any(|s| s.signature_text.contains("PaymentGateway")));
    }
}
