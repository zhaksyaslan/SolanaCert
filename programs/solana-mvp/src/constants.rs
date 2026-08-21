use anchor_lang::prelude::*;

#[constant]
pub const CERTIFICATE_SEED: &[u8] = b"certificate";

#[constant]
pub const CERTIFICATE_ATTEMPT_SEED: &[u8] = b"certificate_attempt";

pub const ISSUER_AUTHORITY: Pubkey = pubkey!("738Q2sRD2Tf7cVFfhFRueoPCsLF7wTGcbivdgpVEYVmK");

#[constant]
pub const MINIMUM_PASSING_SCORE: u8 = 80;
