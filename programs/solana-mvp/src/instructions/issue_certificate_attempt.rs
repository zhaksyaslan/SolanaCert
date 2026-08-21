use anchor_lang::prelude::*;

use crate::{
    constants::{CERTIFICATE_ATTEMPT_SEED, ISSUER_AUTHORITY, MINIMUM_PASSING_SCORE},
    error::ErrorCode,
    state::Certificate,
};

#[derive(Accounts)]
#[instruction(
    certification_id: [u8; 32],
    _score: u8,
    exam_result_hash: [u8; 32]
)]
pub struct IssueCertificateAttempt<'info> {
    #[account(
        mut,
        address = ISSUER_AUTHORITY @ ErrorCode::UnauthorizedIssuer
    )]
    pub issuer: Signer<'info>,
    pub candidate_wallet: SystemAccount<'info>,
    #[account(
        init,
        payer = issuer,
        space = 8 + Certificate::INIT_SPACE,
        seeds = [
            CERTIFICATE_ATTEMPT_SEED,
            certification_id.as_ref(),
            candidate_wallet.key().as_ref(),
            exam_result_hash.as_ref()
        ],
        bump
    )]
    pub certificate_attempt: Account<'info, Certificate>,
    pub system_program: Program<'info, System>,
}

pub fn handle_issue_certificate_attempt(
    ctx: Context<IssueCertificateAttempt>,
    certification_id: [u8; 32],
    score: u8,
    exam_result_hash: [u8; 32],
) -> Result<()> {
    require!(
        (MINIMUM_PASSING_SCORE..=100).contains(&score),
        ErrorCode::InvalidScore
    );

    let certificate = &mut ctx.accounts.certificate_attempt;
    certificate.candidate_wallet = ctx.accounts.candidate_wallet.key();
    certificate.issuer_wallet = ctx.accounts.issuer.key();
    certificate.certification_id = certification_id;
    certificate.score = score;
    certificate.issued_at = Clock::get()?.unix_timestamp;
    certificate.exam_result_hash = exam_result_hash;
    certificate.revoked = false;

    Ok(())
}
