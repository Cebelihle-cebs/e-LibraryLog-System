const ShiftExchangeService = require('../../../services/shiftExchangeService');

/**
 * @desc Request a new shift exchange
 * @route POST /api/shift-exchanges
 */
exports.requestExchange = async (req, res) => {
  try {
    const requester_id = req.user.id; // Get from authenticated user
    const { shiftFK_id, accepter_id, specific_assistant_id, reason } = req.body;

    // Validate input
    if (!shiftFK_id) {
      return res.status(400).json({
        success: false,
        message: 'shiftFK_id is required.',
      });
    }

    if (!reason || reason.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'reason is required.',
      });
    }

    // If specific_assistant_id is provided, use it; otherwise broadcast (null)
    const newExchange = await ShiftExchangeService.requestExchange({
      shiftFK_id: parseInt(shiftFK_id),
      requester_id,
      accepter_id: null, // Don't use accepter_id for new requests
      specific_assistant_id: specific_assistant_id ? parseInt(specific_assistant_id) : null,
      reason: reason.trim(),
    });

    res.status(201).json({
      success: true,
      message: specific_assistant_id 
        ? 'Shift exchange request sent to specific student assistant.'
        : 'Shift exchange request broadcasted to all students in your location, campus, and schedule type.',
      data: newExchange,
    });
  } catch (error) {
    console.error('Error creating shift exchange:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error creating shift exchange request.',
    });
  }
};

/**
 * @desc Get all shift exchange requests
 * @route GET /api/shift-exchanges
 */
exports.listAllExchanges = async (req, res) => {
  try {
    const exchanges = await ShiftExchangeService.listAll();

    res.status(200).json({
      success: true,
      message: 'Shift exchange requests retrieved successfully.',
      count: exchanges.length,
      data: exchanges,
    });
  } catch (error) {
    console.error('Error fetching shift exchanges:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching shift exchange requests.',
      error: error.message,
    });
  }
};

/**
 * @desc Respond to a shift exchange (accept or reject) - Student Assistant
 * @route PUT /api/shift-exchanges/:id/respond
 */
exports.respondToExchange = async (req, res) => {
  try {
    const exchange_id = parseInt(req.params.id);
    const { status, return_shift_id } = req.body;
    const studAssi_id = req.user.id; // Get from authenticated user

    // Validate input
    if (!status) {
      return res.status(400).json({
        success: false,
        message: 'status is required (ACCEPTED or REJECTED).',
      });
    }

    // Validate enum
    const validStatuses = ['ACCEPTED', 'REJECTED'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${validStatuses.join(', ')}`,
      });
    }

    // If accepted, return_shift_id is required
    if (status === 'ACCEPTED' && !return_shift_id) {
      return res.status(400).json({
        success: false,
        message: 'return_shift_id is required when accepting an exchange. You must provide one of your shifts to give back.',
      });
    }

    const updatedExchange = await ShiftExchangeService.respondToExchange(
      exchange_id,
      status,
      studAssi_id,
      return_shift_id ? parseInt(return_shift_id) : null
    );

    res.status(200).json({
      success: true,
      message: status === 'ACCEPTED' 
        ? 'Shift exchange accepted! Your shifts have been swapped.'
        : 'Shift exchange request rejected.',
      data: updatedExchange,
    });
  } catch (error) {
    console.error('Error updating shift exchange:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error updating shift exchange request.',
    });
  }
};

/**
 * @desc Get my shift exchanges (as requester or accepter)
 * @route GET /api/shift-exchanges/my-exchanges
 */
exports.getMyExchanges = async (req, res) => {
  try {
    const studAssi_id = req.user.id;
    console.log('📊 getMyExchanges controller - Student Assistant ID:', studAssi_id);
    console.log('📊 getMyExchanges controller - req.user:', req.user);
    console.log('📊 getMyExchanges controller - studAssi_id type:', typeof studAssi_id);
    
    if (!studAssi_id || isNaN(parseInt(studAssi_id))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid student assistant ID',
      });
    }
    
    const exchanges = await ShiftExchangeService.getMyExchanges(studAssi_id);
    console.log('📊 getMyExchanges controller - Found exchanges:', exchanges.length);
    console.log('📊 getMyExchanges controller - Exchange IDs:', exchanges.map(e => e.exchange_id));

    res.status(200).json({
      success: true,
      message: 'Shift exchanges retrieved successfully.',
      count: exchanges.length,
      data: exchanges,
    });
  } catch (error) {
    console.error('❌ Error fetching shift exchanges:', error);
    console.error('❌ Error message:', error.message);
    console.error('❌ Error stack:', error.stack);
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching shift exchanges.',
      error: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    });
  }
};

/**
 * @desc Get pending shift exchange requests (requests I can accept)
 * @route GET /api/shift-exchanges/pending
 */
exports.getPendingRequests = async (req, res) => {
  try {
    const studAssi_id = req.user.id;
    const requests = await ShiftExchangeService.getPendingRequestsForStudent(studAssi_id);

    res.status(200).json({
      success: true,
      message: 'Pending shift exchange requests retrieved successfully.',
      count: requests.length,
      data: requests,
    });
  } catch (error) {
    console.error('Error fetching pending requests:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Error fetching pending requests.',
    });
  }
};
