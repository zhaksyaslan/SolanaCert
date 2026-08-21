use anchor_lang::prelude::*;

#[account]
#[derive(InitSpace)]
pub struct Certificate {
    pub candidate_wallet: Pubkey,
    pub issuer_wallet: Pubkey,
    pub certification_id: [u8; 32],
    pub score: u8,
    pub issued_at: i64,
    pub exam_result_hash: [u8; 32],
    pub revoked: bool,
}
