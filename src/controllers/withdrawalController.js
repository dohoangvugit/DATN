const getInforModel = require('../models/getInforModel')
const updateBalanceModel = require('../models/updateBalanceModel')
const wallet = require('../config/wallet')
const { ethers } = require('ethers')

const validateWithdrawRequest = async (authUserId, body) => {
    const { amount, address } = body

    if (!amount || !address) {
        return { status: 400, message: 'Nhập thiếu thông tin' }
    }

    if (amount < 0.01) {
        return { status: 400, message: 'Số tiền rút phải từ 0.01 POL trở lên' }
    }

    if (!ethers.isAddress(address)) {
        return { status: 400, message: 'Địa chỉ ví nhận không hợp lệ' }
    }

    let amountWei

    try {
        amountWei = ethers.parseEther(amount.toString())
    } catch (error) {
        return { status: 400, message: 'Số tiền POL không hợp lệ' }
    }

    const { data: balanceData, error } = await getInforModel.getBalance(authUserId)

    if (error || !balanceData) {
        return { status: 400, message: 'Lỗi truy xuất thông tin' }
    }

    if (balanceData.balance <amount) {
        return { status: 400, message: 'Số dư không đủ' }
    }

    return {
        valid: true,
        amountWei,
        address,
        balance: balanceData.balance,
        amount
    }
}

const withdrawalController = {
    renderWithdraw: async (req, res) => {
        try {
            const { data: balance, error } = await getInforModel.getBalance(req.user.id)

            if (error || !balance) {
                console.error('Lỗi truy xuất số dư khi mở trang rút tiền:', error)
                return res.status(500).json({ message: 'Không thể tải thông tin số dư.' })
            }

            return res.render('withdraw', { balance })
        } catch (error) {
            console.error('Lỗi khi mở trang rút tiền:', error)
            return res.status(500).json({ message: 'Lỗi máy chủ khi tải trang rút tiền.' })
        }
    },

    validateWithdraw: async (req, res) => {
        try {
            const result = await validateWithdrawRequest(req.user.id, req.body)

            return res.status(200).json({
                message: 'Thông tin rút tiền hợp lệ',
                amount: result.amount,
                address: result.address,
                balance: result.balance
            })
        } catch (error) {
            return res.status(500).json({
                message: 'Lỗi server',
                error: error.message
            })
        }
    },

    postWithdraw: async (req, res) => {
        const authUserId = req.user.id
        try {
            const validation = await validateWithdrawRequest(authUserId, req.body)

            try {
                const request = {
                    to: validation.address,
                    value: validation.amountWei
                }

                const response = await wallet.sendTransaction(request)
                const receipt = await response.wait()

                if (receipt.status === 1) {
                    const newBalance = Number(validation.balance) - Number(validation.amount)

                    const { error: errorUpdateBalance } = await updateBalanceModel.updateBalance(authUserId, newBalance)
                    
                    if (errorUpdateBalance) {
                        console.error('Lỗi cập nhật balance trong DB sau khi đã chuyển tiền:', errorUpdateBalance)
                    }
                    
                    return res.status(200).json({
                        message: 'thanh toán thành công',
                        txHash: response.hash,
                        balance: newBalance
                    })
                } else {
                    return res.status(400).json({
                        message: 'thanh toán thất bại'
                    })
                }

            } catch (error) {
                console.error('loi giao dich:', error)
                return res.status(500).json({ error: 'giao dich that bai', message: error.message })
            }

        } catch (error) {
            console.error(error)
            res.status(500).json({
                message: 'lỗi server',
                error: error.message
            })
        }
    }
}

module.exports = withdrawalController