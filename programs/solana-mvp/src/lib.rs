pub mod constants;
pub mod error;
pub mod instructions;
pub mod state;

use anchor_lang::prelude::*;

pub use constants::*;
pub use instructions::*;
pub use state::*;

declare_id!("dKykBSQ8tqym79fd5cJhEnX1uQGKnnjce22wpeq3hvG");

#[program]
pub mod solana_mvp {
    use super::*;

    pub fn issue_certificate(
        ctx: Context<IssueCertificate>,
        certification_id: [u8; 32],
        score: u8,
        exam_result_hash: [u8; 32],
    ) -> Result<()> {
        crate::instructions::issue_certificate::handle_issue_certificate(
            ctx,
            certification_id,
            score,
            exam_result_hash,
        )
    }

    pub fn issue_certificate_attempt(
        ctx: Context<IssueCertificateAttempt>,
        certification_id: [u8; 32],
        score: u8,
        exam_result_hash: [u8; 32],
    ) -> Result<()> {
        crate::instructions::issue_certificate_attempt::handle_issue_certificate_attempt(
            ctx,
            certification_id,
            score,
            exam_result_hash,
        )
    }
}
