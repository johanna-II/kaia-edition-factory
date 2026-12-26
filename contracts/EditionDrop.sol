// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IEditionNFT {
    function mintWithTokenURI(
        address to,
        uint256 editionId,
        string calldata uri
    ) external returns (uint256);

    function tokenURI(uint256 tokenId) external view returns (string memory);

    function ownerOf(uint256 tokenId) external view returns (address);
}

/// @title EditionDrop
/// @notice Creates editions, sells for KAIA, airdrops, and mints after off-chain KRW payment.
contract EditionDrop {
    struct Edition {
        uint256 maxSupply;
        uint256 minted;
        uint256 quantityPerUser;
        uint256 priceKaia;
        uint256 priceKrw;
        uint64 startAt;
        uint64 endAt;
        bool airdrop;
        bool coinPay;
        bool offchainPay;
        bool exists;
        string uri;
    }

    address public owner;
    IEditionNFT public immutable nft;
    uint256 public nextEditionId = 1;

    mapping(uint256 => Edition) public editions;
    mapping(uint256 => mapping(address => uint256)) public mintedByUser;
    mapping(bytes32 => bool) public usedPaymentRef;

    event EditionCreated(
        uint256 indexed editionId,
        uint256 maxSupply,
        uint256 priceKaia,
        uint256 priceKrw,
        bool airdrop
    );
    event Purchased(uint256 indexed editionId, address indexed buyer, uint256 indexed tokenId);
    event AirdropClaimed(uint256 indexed editionId, address indexed claimer, uint256 indexed tokenId);
    event OffchainMinted(
        uint256 indexed editionId,
        address indexed to,
        uint256 indexed tokenId,
        bytes32 paymentRef
    );

    error NotOwner();
    error UnknownEdition();
    error SoldOut();
    error NotStarted();
    error Ended();
    error WrongPayment();
    error NotAirdrop();
    error AirdropRequired();
    error PerUserLimit();
    error OffchainNotAllowed();
    error PaymentRefUsed();
    error TransferFailed();

    constructor(address nftAddress) {
        owner = msg.sender;
        nft = IEditionNFT(nftAddress);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function createEdition(
        uint256 maxSupply,
        uint256 quantityPerUser,
        uint256 priceKaia,
        uint256 priceKrw,
        uint64 startAt,
        uint64 endAt,
        bool coinPay,
        bool offchainPay,
        string calldata uri
    ) external onlyOwner returns (uint256 editionId) {
        bool airdrop = priceKaia == 0 && priceKrw == 0;
        editionId = nextEditionId;
        nextEditionId += 1;
        editions[editionId] = Edition({
            maxSupply: maxSupply,
            minted: 0,
            quantityPerUser: quantityPerUser == 0 ? 1 : quantityPerUser,
            priceKaia: priceKaia,
            priceKrw: priceKrw,
            startAt: startAt,
            endAt: endAt,
            airdrop: airdrop,
            coinPay: airdrop ? false : coinPay,
            offchainPay: airdrop ? false : offchainPay,
            exists: true,
            uri: uri
        });
        emit EditionCreated(editionId, maxSupply, priceKaia, priceKrw, airdrop);
    }

    function buy(uint256 editionId) external payable returns (uint256 tokenId) {
        Edition storage edition = _live(editionId);
        if (edition.airdrop) revert AirdropRequired();
        if (!edition.coinPay) revert WrongPayment();
        if (msg.value != edition.priceKaia) revert WrongPayment();
        tokenId = _mintTo(edition, editionId, msg.sender);
        emit Purchased(editionId, msg.sender, tokenId);
        (bool ok, ) = owner.call{value: msg.value}("");
        if (!ok) revert TransferFailed();
    }

    function claimAirdrop(uint256 editionId) external returns (uint256 tokenId) {
        Edition storage edition = _live(editionId);
        if (!edition.airdrop) revert NotAirdrop();
        tokenId = _mintTo(edition, editionId, msg.sender);
        emit AirdropClaimed(editionId, msg.sender, tokenId);
    }

    function operatorMint(uint256 editionId, address to) external onlyOwner returns (uint256 tokenId) {
        Edition storage edition = _live(editionId);
        tokenId = _mintTo(edition, editionId, to);
    }

    function mintPaid(
        uint256 editionId,
        address to,
        bytes32 paymentRef
    ) external onlyOwner returns (uint256 tokenId) {
        Edition storage edition = _live(editionId);
        if (!edition.offchainPay) revert OffchainNotAllowed();
        if (usedPaymentRef[paymentRef]) revert PaymentRefUsed();
        usedPaymentRef[paymentRef] = true;
        tokenId = _mintTo(edition, editionId, to);
        emit OffchainMinted(editionId, to, tokenId, paymentRef);
    }

    function remaining(uint256 editionId) external view returns (uint256) {
        Edition storage edition = editions[editionId];
        if (!edition.exists) revert UnknownEdition();
        return edition.maxSupply - edition.minted;
    }

    function _live(uint256 editionId) private view returns (Edition storage edition) {
        edition = editions[editionId];
        if (!edition.exists) revert UnknownEdition();
        if (block.timestamp < edition.startAt) revert NotStarted();
        if (edition.endAt != 0 && block.timestamp > edition.endAt) revert Ended();
    }

    function _mintTo(
        Edition storage edition,
        uint256 editionId,
        address to
    ) private returns (uint256 tokenId) {
        if (edition.minted >= edition.maxSupply) revert SoldOut();
        if (mintedByUser[editionId][to] >= edition.quantityPerUser) revert PerUserLimit();
        edition.minted += 1;
        mintedByUser[editionId][to] += 1;
        tokenId = nft.mintWithTokenURI(to, editionId, edition.uri);
    }
}
