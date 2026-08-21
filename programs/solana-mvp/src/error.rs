use anchor_lang::prelude::*;

#[error_code]
pub enum ErrorCode {
    #[msg("Only the configured issuer authority can issue certificates")]
    UnauthorizedIssuer,
    #[msg("Certificate score must be between 80 and 100")]
    InvalidScore,
}
