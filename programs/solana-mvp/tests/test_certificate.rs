use {
    anchor_lang::{
        prelude::Pubkey,
        solana_program::{instruction::Instruction, system_program},
        AccountDeserialize, InstructionData, ToAccountMetas,
    },
    litesvm::LiteSVM,
    solana_keypair::Keypair,
    solana_message::{Message, VersionedMessage},
    solana_signature::Signature,
    solana_signer::Signer,
    solana_transaction::versioned::VersionedTransaction,
};

const CERTIFICATION_ID: [u8; 32] = [7; 32];
const EXAM_RESULT_HASH: [u8; 32] = [9; 32];

fn certificate_address(candidate_wallet: &Pubkey) -> Pubkey {
    Pubkey::find_program_address(
        &[
            solana_mvp::constants::CERTIFICATE_SEED,
            CERTIFICATION_ID.as_ref(),
            candidate_wallet.as_ref(),
        ],
        &solana_mvp::id(),
    )
    .0
}

fn certificate_attempt_address(candidate_wallet: &Pubkey, exam_result_hash: &[u8; 32]) -> Pubkey {
    Pubkey::find_program_address(
        &[
            solana_mvp::constants::CERTIFICATE_ATTEMPT_SEED,
            CERTIFICATION_ID.as_ref(),
            candidate_wallet.as_ref(),
            exam_result_hash.as_ref(),
        ],
        &solana_mvp::id(),
    )
    .0
}

fn setup() -> LiteSVM {
    let mut svm = LiteSVM::new().with_sigverify(false);
    let bytes = include_bytes!(concat!(
        env!("CARGO_TARGET_TMPDIR"),
        "/../deploy/solana_mvp.so"
    ));
    svm.add_program(solana_mvp::id(), bytes).unwrap();
    svm.airdrop(&solana_mvp::constants::ISSUER_AUTHORITY, 1_000_000_000)
        .unwrap();
    svm
}

fn issue_instruction(issuer: Pubkey, candidate_wallet: Pubkey, score: u8) -> Instruction {
    Instruction::new_with_bytes(
        solana_mvp::id(),
        &solana_mvp::instruction::IssueCertificate {
            certification_id: CERTIFICATION_ID,
            score,
            exam_result_hash: EXAM_RESULT_HASH,
        }
        .data(),
        solana_mvp::accounts::IssueCertificate {
            issuer,
            candidate_wallet,
            certificate: certificate_address(&candidate_wallet),
            system_program: system_program::ID,
        }
        .to_account_metas(None),
    )
}

fn issue_attempt_instruction(
    issuer: Pubkey,
    candidate_wallet: Pubkey,
    score: u8,
    exam_result_hash: [u8; 32],
) -> Instruction {
    Instruction::new_with_bytes(
        solana_mvp::id(),
        &solana_mvp::instruction::IssueCertificateAttempt {
            certification_id: CERTIFICATION_ID,
            score,
            exam_result_hash,
        }
        .data(),
        solana_mvp::accounts::IssueCertificateAttempt {
            issuer,
            candidate_wallet,
            certificate_attempt: certificate_attempt_address(
                &candidate_wallet,
                &exam_result_hash,
            ),
            system_program: system_program::ID,
        }
        .to_account_metas(None),
    )
}

fn unsigned_issuer_transaction(
    svm: &LiteSVM,
    instruction: Instruction,
    signature_marker: u8,
) -> VersionedTransaction {
    let message = Message::new_with_blockhash(
        &[instruction],
        Some(&solana_mvp::constants::ISSUER_AUTHORITY),
        &svm.latest_blockhash(),
    );
    VersionedTransaction {
        signatures: vec![Signature::from([signature_marker; 64])],
        message: VersionedMessage::Legacy(message),
    }
}

fn fetch_certificate(svm: &LiteSVM, candidate_wallet: &Pubkey) -> solana_mvp::state::Certificate {
    let account = svm
        .get_account(&certificate_address(candidate_wallet))
        .unwrap();
    let mut data: &[u8] = &account.data;
    solana_mvp::state::Certificate::try_deserialize(&mut data).unwrap()
}

fn fetch_attempt_certificate(
    svm: &LiteSVM,
    candidate_wallet: &Pubkey,
    exam_result_hash: &[u8; 32],
) -> solana_mvp::state::Certificate {
    let account = svm
        .get_account(&certificate_attempt_address(candidate_wallet, exam_result_hash))
        .unwrap();
    let mut data: &[u8] = &account.data;
    solana_mvp::state::Certificate::try_deserialize(&mut data).unwrap()
}

#[test]
fn issuer_can_issue_certificate() {
    let mut svm = setup();
    let candidate = Keypair::new().pubkey();
    svm.airdrop(&candidate, 1_000_000).unwrap();

    let instruction = issue_instruction(solana_mvp::constants::ISSUER_AUTHORITY, candidate, 90);
    let transaction = unsigned_issuer_transaction(&svm, instruction, 1);

    assert!(svm.send_transaction(transaction).is_ok());
}

#[test]
fn random_wallet_cannot_issue_certificate() {
    let mut svm = setup();
    let random_issuer = Keypair::new();
    let candidate = Keypair::new().pubkey();
    svm.airdrop(&random_issuer.pubkey(), 1_000_000_000).unwrap();
    svm.airdrop(&candidate, 1_000_000).unwrap();

    let instruction = issue_instruction(random_issuer.pubkey(), candidate, 90);
    let message = Message::new_with_blockhash(
        &[instruction],
        Some(&random_issuer.pubkey()),
        &svm.latest_blockhash(),
    );
    let transaction =
        VersionedTransaction::try_new(VersionedMessage::Legacy(message), &[&random_issuer])
            .unwrap();

    assert!(svm.send_transaction(transaction).is_err());
    assert!(svm.get_account(&certificate_address(&candidate)).is_none());
}

#[test]
fn certificate_is_linked_to_candidate_and_stores_score() {
    let mut svm = setup();
    let candidate = Keypair::new().pubkey();
    svm.airdrop(&candidate, 1_000_000).unwrap();

    let instruction = issue_instruction(solana_mvp::constants::ISSUER_AUTHORITY, candidate, 90);
    let transaction = unsigned_issuer_transaction(&svm, instruction, 2);
    svm.send_transaction(transaction).unwrap();

    let certificate = fetch_certificate(&svm, &candidate);
    assert_eq!(certificate.candidate_wallet, candidate);
    assert_eq!(
        certificate.issuer_wallet,
        solana_mvp::constants::ISSUER_AUTHORITY
    );
    assert_eq!(certificate.certification_id, CERTIFICATION_ID);
    assert_eq!(certificate.score, 90);
    assert_eq!(certificate.exam_result_hash, EXAM_RESULT_HASH);
    assert!(!certificate.revoked);
}

#[test]
fn duplicate_certificate_fails_and_preserves_existing_state() {
    let mut svm = setup();
    let candidate = Keypair::new().pubkey();
    svm.airdrop(&candidate, 1_000_000).unwrap();

    let first = issue_instruction(solana_mvp::constants::ISSUER_AUTHORITY, candidate, 90);
    let first_transaction = unsigned_issuer_transaction(&svm, first, 3);
    svm.send_transaction(first_transaction).unwrap();

    let duplicate = issue_instruction(solana_mvp::constants::ISSUER_AUTHORITY, candidate, 100);
    let duplicate_transaction = unsigned_issuer_transaction(&svm, duplicate, 4);
    assert!(svm.send_transaction(duplicate_transaction).is_err());

    assert_eq!(fetch_certificate(&svm, &candidate).score, 90);
}

#[test]
fn certificate_data_can_be_fetched_after_creation() {
    let mut svm = setup();
    let candidate = Keypair::new().pubkey();
    svm.airdrop(&candidate, 1_000_000).unwrap();

    let instruction = issue_instruction(solana_mvp::constants::ISSUER_AUTHORITY, candidate, 80);
    let transaction = unsigned_issuer_transaction(&svm, instruction, 5);
    svm.send_transaction(transaction).unwrap();

    let certificate = fetch_certificate(&svm, &candidate);
    assert_eq!(certificate.score, 80);
    assert!(certificate.issued_at >= 0);
}

#[test]
fn issuer_can_issue_a_certificate_for_each_exam_attempt() {
    let mut svm = setup();
    let candidate = Keypair::new().pubkey();
    let first_result_hash = [10; 32];
    let second_result_hash = [11; 32];
    svm.airdrop(&candidate, 1_000_000).unwrap();

    let first = issue_attempt_instruction(
        solana_mvp::constants::ISSUER_AUTHORITY,
        candidate,
        90,
        first_result_hash,
    );
    svm.send_transaction(unsigned_issuer_transaction(&svm, first, 6))
        .unwrap();

    let second = issue_attempt_instruction(
        solana_mvp::constants::ISSUER_AUTHORITY,
        candidate,
        100,
        second_result_hash,
    );
    svm.send_transaction(unsigned_issuer_transaction(&svm, second, 7))
        .unwrap();

    assert_ne!(
        certificate_attempt_address(&candidate, &first_result_hash),
        certificate_attempt_address(&candidate, &second_result_hash)
    );
    assert_eq!(
        fetch_attempt_certificate(&svm, &candidate, &first_result_hash).score,
        90
    );
    assert_eq!(
        fetch_attempt_certificate(&svm, &candidate, &second_result_hash).score,
        100
    );
}

#[test]
fn duplicate_exam_result_cannot_create_a_second_certificate() {
    let mut svm = setup();
    let candidate = Keypair::new().pubkey();
    let exam_result_hash = [12; 32];
    svm.airdrop(&candidate, 1_000_000).unwrap();

    let first = issue_attempt_instruction(
        solana_mvp::constants::ISSUER_AUTHORITY,
        candidate,
        90,
        exam_result_hash,
    );
    svm.send_transaction(unsigned_issuer_transaction(&svm, first, 8))
        .unwrap();

    let duplicate = issue_attempt_instruction(
        solana_mvp::constants::ISSUER_AUTHORITY,
        candidate,
        100,
        exam_result_hash,
    );
    assert!(svm
        .send_transaction(unsigned_issuer_transaction(&svm, duplicate, 9))
        .is_err());
    assert_eq!(
        fetch_attempt_certificate(&svm, &candidate, &exam_result_hash).score,
        90
    );
}

#[test]
fn random_wallet_cannot_issue_an_attempt_certificate() {
    let mut svm = setup();
    let random_issuer = Keypair::new();
    let candidate = Keypair::new().pubkey();
    let exam_result_hash = [13; 32];
    svm.airdrop(&random_issuer.pubkey(), 1_000_000_000)
        .unwrap();
    svm.airdrop(&candidate, 1_000_000).unwrap();

    let instruction = issue_attempt_instruction(
        random_issuer.pubkey(),
        candidate,
        90,
        exam_result_hash,
    );
    let message = Message::new_with_blockhash(
        &[instruction],
        Some(&random_issuer.pubkey()),
        &svm.latest_blockhash(),
    );
    let transaction =
        VersionedTransaction::try_new(VersionedMessage::Legacy(message), &[&random_issuer])
            .unwrap();

    assert!(svm.send_transaction(transaction).is_err());
    assert!(svm
        .get_account(&certificate_attempt_address(&candidate, &exam_result_hash))
        .is_none());
}
