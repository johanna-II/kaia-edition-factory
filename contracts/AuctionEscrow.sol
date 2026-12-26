// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IAuctionNFT {
    function transferFrom(address from, address to, uint256 tokenId) external;

    function ownerOf(uint256 tokenId) external view returns (address);
}

/// @title AuctionEscrow
/// @notice On-chain KAIA auction. NFT is held in escrow until settle or return.
contract AuctionEscrow {
    struct Auction {
        uint256 tokenId;
        address seller;
        uint256 startPrice;
        uint256 maxPrice;
        uint256 highestBid;
        address highestBidder;
        uint64 endAt;
        bool settled;
        bool exists;
    }

    address public owner;
    IAuctionNFT public immutable nft;
    uint256 public nextAuctionId = 1;
    mapping(uint256 => Auction) public auctions;

    event AuctionCreated(
        uint256 indexed auctionId,
        uint256 indexed tokenId,
        uint256 startPrice,
        uint256 maxPrice,
        uint64 endAt
    );
    event BidPlaced(uint256 indexed auctionId, address indexed bidder, uint256 amount);
    event Settled(uint256 indexed auctionId, address indexed winner, uint256 amount);
    event Unsold(uint256 indexed auctionId);

    error NotOwner();
    error UnknownAuction();
    error NotSeller();
    error AuctionClosed();
    error AuctionOpen();
    error BidTooLow();
    error BidTooHigh();
    error AlreadySettled();
    error TransferFailed();
    error ZeroAddress();

    constructor(address nftAddress) {
        owner = msg.sender;
        nft = IAuctionNFT(nftAddress);
    }

    function createAuction(
        uint256 tokenId,
        uint256 startPrice,
        uint256 maxPrice,
        uint64 endAt
    ) external returns (uint256 auctionId) {
        if (nft.ownerOf(tokenId) != msg.sender) revert NotSeller();
        nft.transferFrom(msg.sender, address(this), tokenId);
        auctionId = nextAuctionId;
        nextAuctionId += 1;
        auctions[auctionId] = Auction({
            tokenId: tokenId,
            seller: msg.sender,
            startPrice: startPrice,
            maxPrice: maxPrice,
            highestBid: 0,
            highestBidder: address(0),
            endAt: endAt,
            settled: false,
            exists: true
        });
        emit AuctionCreated(auctionId, tokenId, startPrice, maxPrice, endAt);
    }

    function bid(uint256 auctionId) external payable {
        Auction storage auction = auctions[auctionId];
        if (!auction.exists) revert UnknownAuction();
        if (auction.settled) revert AlreadySettled();
        if (block.timestamp > auction.endAt) revert AuctionClosed();
        uint256 floor = auction.highestBid == 0 ? auction.startPrice : auction.highestBid + 1;
        if (msg.value < floor) revert BidTooLow();
        if (auction.maxPrice != 0 && msg.value > auction.maxPrice) revert BidTooHigh();

        address previous = auction.highestBidder;
        uint256 previousBid = auction.highestBid;
        auction.highestBid = msg.value;
        auction.highestBidder = msg.sender;
        emit BidPlaced(auctionId, msg.sender, msg.value);

        if (previous != address(0)) {
            (bool refunded, ) = previous.call{value: previousBid}("");
            if (!refunded) revert TransferFailed();
        }

        if (auction.maxPrice != 0 && msg.value == auction.maxPrice) {
            _settle(auctionId, auction);
        }
    }

    function settle(uint256 auctionId) external {
        Auction storage auction = auctions[auctionId];
        if (!auction.exists) revert UnknownAuction();
        if (auction.settled) revert AlreadySettled();
        if (block.timestamp <= auction.endAt) revert AuctionOpen();
        _settle(auctionId, auction);
    }

    function _settle(uint256 auctionId, Auction storage auction) private {
        auction.settled = true;
        if (auction.highestBidder == address(0)) {
            nft.transferFrom(address(this), auction.seller, auction.tokenId);
            emit Unsold(auctionId);
            return;
        }
        nft.transferFrom(address(this), auction.highestBidder, auction.tokenId);
        (bool paid, ) = auction.seller.call{value: auction.highestBid}("");
        if (!paid) revert TransferFailed();
        emit Settled(auctionId, auction.highestBidder, auction.highestBid);
    }

    function onERC721Received(
        address,
        address,
        uint256,
        bytes calldata
    ) external pure returns (bytes4) {
        return this.onERC721Received.selector;
    }
}
